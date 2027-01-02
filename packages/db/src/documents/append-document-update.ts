import { TransactionCanceledException } from '@aws-sdk/client-dynamodb'
import { TransactWriteCommand } from '@aws-sdk/lib-dynamodb'
import {
  AppError,
  MAX_TRANSACTION_ITEMS,
  SCHEMA_VERSION,
  isEntityId,
  type OriginRange,
} from '@family-hub/core'
import type { DbContext } from '../client/db-context'
import { documentKey } from '../keys/document-key'
import { listKey } from '../keys/list-key'
import { originRangeKey } from '../keys/origin-range-key'
import { updateKey } from '../keys/update-key'
import { toOriginRangeItem } from '../mappers/origin-range-mapper'
import { getDocumentMeta } from './document-meta'
import { selectRangesToStore } from './select-ranges-to-store'

const MAX_RETRIES = 3
const RETRY_BASE_DELAY_MS = 10
const RETRY_JITTER_MS = 30
const RETRYABLE_CODES = new Set(['ConditionalCheckFailed', 'TransactionConflict'])

export interface AppendDocumentUpdateInput {
  docId: string
  update: Uint8Array
  by: string | null
  clientId: string
  at: string
  newRanges: OriginRange[]
  expectedSeq?: number
}

type TransactItems = NonNullable<
  ConstructorParameters<typeof TransactWriteCommand>[0]['TransactItems']
>

interface Plan {
  items: TransactItems
  listCheckIndex: number | null
  rangeIndexes: number[]
}

function metaItem(
  ctx: DbContext,
  householdId: string,
  input: AppendDocumentUpdateInput,
  seq: number,
): TransactItems[number] {
  const first = seq === 0
  return {
    Update: {
      TableName: ctx.tableName,
      Key: documentKey(householdId, input.docId),
      UpdateExpression:
        'SET seq = :next, updatedAt = :at, entity = :entity, hhId = :hhId, docId = :docId, ' +
        'snapshotSeq = if_not_exists(snapshotSeq, :zero), ' +
        'schemaVersion = if_not_exists(schemaVersion, :version)',
      ConditionExpression: first ? 'attribute_not_exists(pk)' : 'seq = :seq',
      ExpressionAttributeValues: {
        ':next': seq + 1,
        ':at': input.at,
        ':entity': 'docMeta',
        ':hhId': householdId,
        ':docId': input.docId,
        ':zero': 0,
        ':version': SCHEMA_VERSION,
        ...(first ? {} : { ':seq': seq }),
      },
    },
  }
}

function updateItem(
  ctx: DbContext,
  householdId: string,
  input: AppendDocumentUpdateInput,
  seq: number,
): TransactItems[number] {
  return {
    Put: {
      TableName: ctx.tableName,
      Item: {
        ...updateKey(householdId, input.docId, seq + 1),
        entity: 'docUpdate',
        hhId: householdId,
        docId: input.docId,
        seq: seq + 1,
        update: input.update,
        by: input.by,
        clientId: input.clientId,
        at: input.at,
      },
      ConditionExpression: 'attribute_not_exists(pk)',
    },
  }
}

function rangeItem(
  ctx: DbContext,
  householdId: string,
  docId: string,
  range: OriginRange,
): TransactItems[number] {
  return {
    Put: {
      TableName: ctx.tableName,
      Item: {
        ...originRangeKey(householdId, docId, range.client, range.clock),
        ...toOriginRangeItem(householdId, docId, range),
      },
      ConditionExpression: 'attribute_not_exists(pk)',
    },
  }
}

function plan(
  ctx: DbContext,
  householdId: string,
  input: AppendDocumentUpdateInput,
  seq: number,
  ranges: OriginRange[],
): Plan {
  const checksList = seq === 0 && isEntityId('lst', input.docId)
  const fixedItems = checksList ? 3 : 2
  if (ranges.length > MAX_TRANSACTION_ITEMS - fixedItems) {
    throw new AppError('DOCUMENT_TOO_LARGE')
  }
  const items: TransactItems = [
    metaItem(ctx, householdId, input, seq),
    updateItem(ctx, householdId, input, seq),
    ...ranges.map((range) => rangeItem(ctx, householdId, input.docId, range)),
  ]
  const rangeIndexes = ranges.map((_, index) => index + 2)
  if (!checksList) return { items, listCheckIndex: null, rangeIndexes }
  items.push({
    ConditionCheck: {
      TableName: ctx.tableName,
      Key: listKey(householdId, input.docId),
      ConditionExpression: 'attribute_exists(pk)',
    },
  })
  return { items, listCheckIndex: items.length - 1, rangeIndexes }
}

function isRetryable(
  error: unknown,
  { listCheckIndex, rangeIndexes }: Plan,
  expectedSeq: number | undefined,
): boolean {
  if (!(error instanceof TransactionCanceledException)) throw error
  const codes = (error.CancellationReasons ?? []).map((reason) => reason.Code)
  if (listCheckIndex !== null && codes[listCheckIndex] === 'ConditionalCheckFailed') {
    throw new AppError('NOT_FOUND')
  }
  const stale = codes[0] === 'ConditionalCheckFailed' || codes[1] === 'ConditionalCheckFailed'
  if (expectedSeq !== undefined && stale) throw new AppError('CONFLICT')
  if (rangeIndexes.some((index) => codes[index] === 'ConditionalCheckFailed')) {
    throw new AppError('DOCUMENT_UPDATE_REJECTED', { reason: 'range_taken' })
  }
  return codes.some((code) => code !== undefined && RETRYABLE_CODES.has(code))
}

function pause(attempt: number): Promise<void> {
  const delayMs = RETRY_BASE_DELAY_MS * (attempt + 1) + Math.random() * RETRY_JITTER_MS
  return new Promise((resolve) => setTimeout(resolve, delayMs))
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
      await pause(attempt)
    }
  }
  throw new AppError('CONFLICT')
}
