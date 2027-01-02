import { TransactionCanceledException } from '@aws-sdk/client-dynamodb'
import { TransactWriteCommand } from '@aws-sdk/lib-dynamodb'
import { AppError, MAX_TRANSACTION_ITEMS, isEntityId, type OriginRange } from '@family-hub/core'
import type { DbContext } from '../client/db-context'
import { listKey } from '../keys/list-key'
import { markerItem, metaItem, rangeItem, updateItem, type TransactItems } from './append-items'
import { getDocumentMeta } from './document-meta'
import { pauseBeforeRetry } from './pause-before-retry'
import { selectRangesToStore } from './select-ranges-to-store'
const MAX_RETRIES = 3
const RETRYABLE_CODES = new Set(['ConditionalCheckFailed', 'TransactionConflict'])

export interface AppendDocumentUpdateInput {
  docId: string
  update: Uint8Array
  by: string | null
  clientId: string
  at: string
  newRanges: OriginRange[]
  expectedSeq?: number
  markerIds?: string[]
}

interface Plan {
  items: TransactItems
  listCheckIndex: number | null
  rangeIndexes: number[]
  markerIndexes: number[]
}

function plan(
  ctx: DbContext,
  householdId: string,
  input: AppendDocumentUpdateInput,
  seq: number,
  ranges: OriginRange[],
): Plan {
  const checksList = seq === 0 && isEntityId('lst', input.docId)
  const markerIds = input.markerIds ?? []
  const fixedItems = (checksList ? 3 : 2) + markerIds.length
  if (ranges.length > MAX_TRANSACTION_ITEMS - fixedItems) {
    throw new AppError('DOCUMENT_TOO_LARGE')
  }
  const items: TransactItems = [
    metaItem(ctx, householdId, input, seq),
    updateItem(ctx, householdId, input, seq),
    ...ranges.map((range) => rangeItem(ctx, householdId, input.docId, range)),
    ...markerIds.map((id) => markerItem(ctx, householdId, input.docId, id)),
  ]
  const rangeIndexes = ranges.map((_, index) => index + 2)
  const markerIndexes = markerIds.map((_, index) => index + 2 + ranges.length)
  if (!checksList) return { items, listCheckIndex: null, rangeIndexes, markerIndexes }
  items.push({
    ConditionCheck: {
      TableName: ctx.tableName,
      Key: listKey(householdId, input.docId),
      ConditionExpression: 'attribute_exists(pk)',
    },
  })
  return { items, listCheckIndex: items.length - 1, rangeIndexes, markerIndexes }
}

function isRetryable(
  error: unknown,
  { listCheckIndex, rangeIndexes, markerIndexes }: Plan,
  expectedSeq: number | undefined,
): boolean {
  if (!(error instanceof TransactionCanceledException)) throw error
  const codes = (error.CancellationReasons ?? []).map((reason) => reason.Code)
  if (listCheckIndex !== null && codes[listCheckIndex] === 'ConditionalCheckFailed') {
    throw new AppError('NOT_FOUND')
  }
  if (markerIndexes.some((index) => codes[index] === 'ConditionalCheckFailed')) {
    throw new AppError('DOCUMENT_UPDATE_REJECTED', { reason: 'not_permitted' })
  }
  const stale = codes[0] === 'ConditionalCheckFailed'
  if (expectedSeq !== undefined && stale) throw new AppError('CONFLICT')
  if (rangeIndexes.some((index) => codes[index] === 'ConditionalCheckFailed')) {
    throw new AppError('DOCUMENT_UPDATE_REJECTED', { reason: 'range_taken' })
  }
  return codes.some((code) => code !== undefined && RETRYABLE_CODES.has(code))
}

export async function appendDocumentUpdate(
  ctx: DbContext,
  householdId: string,
  input: AppendDocumentUpdateInput,
): Promise<number> {
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt += 1) {
    const seq =
      input.expectedSeq ?? (await getDocumentMeta(ctx, householdId, input.docId))?.seq ?? 0
    const ranges = await selectRangesToStore(ctx, householdId, input.docId, input.newRanges)
    const appendPlan = plan(ctx, householdId, input, seq, ranges)
    try {
      await ctx.client.send(new TransactWriteCommand({ TransactItems: appendPlan.items }))
      return seq + 1
    } catch (error) {
      if (!isRetryable(error, appendPlan, input.expectedSeq)) throw error
      await pauseBeforeRetry(attempt)
    }
  }
  throw new AppError('CONFLICT')
}
