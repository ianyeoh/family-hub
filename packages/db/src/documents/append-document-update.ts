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

const MAX_RETRIES = 3
const RETRYABLE_CODES = new Set(['ConditionalCheckFailed', 'TransactionConflict'])

export interface AppendDocumentUpdateInput {
  docId: string
  update: Uint8Array
  by: string | null
  clientId: string
  at: string
  newRanges: OriginRange[]
}

type TransactItems = NonNullable<
  ConstructorParameters<typeof TransactWriteCommand>[0]['TransactItems']
>

interface Plan {
  items: TransactItems
  listCheckIndex: number | null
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
    },
  }
}

function plan(
  ctx: DbContext,
  householdId: string,
  input: AppendDocumentUpdateInput,
  seq: number,
): Plan {
  const checksList = seq === 0 && isEntityId('lst', input.docId)
  const fixedItems = checksList ? 3 : 2
  if (input.newRanges.length > MAX_TRANSACTION_ITEMS - fixedItems) {
    throw new AppError('DOCUMENT_TOO_LARGE')
  }
  const items: TransactItems = [
    metaItem(ctx, householdId, input, seq),
    updateItem(ctx, householdId, input, seq),
    ...input.newRanges.map((range) => rangeItem(ctx, householdId, input.docId, range)),
  ]
  if (!checksList) return { items, listCheckIndex: null }
  items.push({
    ConditionCheck: {
      TableName: ctx.tableName,
      Key: listKey(householdId, input.docId),
      ConditionExpression: 'attribute_exists(pk)',
    },
  })
  return { items, listCheckIndex: items.length - 1 }
}

function isRetryable(error: unknown, listCheckIndex: number | null): boolean {
  if (!(error instanceof TransactionCanceledException)) throw error
  const codes = (error.CancellationReasons ?? []).map((reason) => reason.Code)
  if (listCheckIndex !== null && codes[listCheckIndex] === 'ConditionalCheckFailed') {
    throw new AppError('NOT_FOUND')
  }
  return codes.some((code) => code !== undefined && RETRYABLE_CODES.has(code))
}

export async function appendDocumentUpdate(
  ctx: DbContext,
  householdId: string,
  input: AppendDocumentUpdateInput,
): Promise<number> {
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt += 1) {
    const seq = (await getDocumentMeta(ctx, householdId, input.docId))?.seq ?? 0
    const { items, listCheckIndex } = plan(ctx, householdId, input, seq)
    try {
      await ctx.client.send(new TransactWriteCommand({ TransactItems: items }))
      return seq + 1
    } catch (error) {
      if (!isRetryable(error, listCheckIndex)) throw error
    }
  }
  throw new AppError('CONFLICT')
}
