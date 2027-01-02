import type { PutCommandInput, TransactWriteCommand } from '@aws-sdk/lib-dynamodb'
import { SCHEMA_VERSION, type OriginRange } from '@family-hub/core'
import type { DbContext } from '../client/db-context'
import { documentKey } from '../keys/document-key'
import { entityMarkerKey } from '../keys/entity-marker-key'
import { originRangeKey } from '../keys/origin-range-key'
import { updateKey } from '../keys/update-key'
import { toOriginRangeItem } from '../mappers/origin-range-mapper'

export interface UpdateItemInput {
  docId: string
  update: Uint8Array
  by: string | null
  clientId: string
  at: string
}

export type TransactItems = NonNullable<
  ConstructorParameters<typeof TransactWriteCommand>[0]['TransactItems']
>

export function metaItem(
  ctx: DbContext,
  householdId: string,
  input: UpdateItemInput,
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

export function updateItem(
  ctx: DbContext,
  householdId: string,
  input: UpdateItemInput,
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

export function rangeItem(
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

export function markerPut(
  ctx: DbContext,
  householdId: string,
  docId: string,
  entityId: string,
): PutCommandInput {
  return {
    TableName: ctx.tableName,
    Item: {
      ...entityMarkerKey(householdId, docId, entityId),
      entity: 'entityMarker',
      hhId: householdId,
      docId,
      entityId,
    },
    ConditionExpression: 'attribute_not_exists(pk)',
  }
}

export function markerItem(
  ctx: DbContext,
  householdId: string,
  docId: string,
  entityId: string,
): TransactItems[number] {
  return { Put: markerPut(ctx, householdId, docId, entityId) }
}
