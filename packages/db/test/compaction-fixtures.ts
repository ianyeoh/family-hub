import { PutCommand, QueryCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb'
import {
  createIdGenerator,
  createSharedDocument,
  SCHEMA_VERSION,
  toEventId,
  type CalendarEvent,
  type SharedDocument,
} from '@family-hub/core'
import { buildCalendarEvent } from '@family-hub/core/testing'
import {
  documentKey,
  getDocumentMeta,
  householdPartition,
  updateKey,
  type DbContext,
} from '../src/index'
import { BY, CLIENT, NOW } from './document-fixtures'

const generator = createIdGenerator({ now: () => NOW }, Math.random)

export function openCalendar(state?: Uint8Array): SharedDocument {
  return createSharedDocument({
    docId: 'cal',
    clock: { now: () => NOW },
    actor: { memberId: null, clientId: CLIENT },
    ...(state === undefined ? {} : { state }),
  })
}

export async function appendEvents(
  ctx: DbContext,
  householdId: string,
  count: number,
  document: SharedDocument = openCalendar(),
): Promise<SharedDocument> {
  const first = ((await getDocumentMeta(ctx, householdId, 'cal'))?.seq ?? 0) + 1
  const updates = Array.from({ length: count }, (_, index) =>
    document.applyLocalChange({
      kind: 'event.create',
      event: buildCalendarEvent({
        id: toEventId(generator.newId('evt')),
        title: `e${String(index)}`,
      }),
    }),
  )
  await Promise.all(
    updates.map((update, index) =>
      ctx.client.send(
        new PutCommand({
          TableName: ctx.tableName,
          Item: {
            ...updateKey(householdId, 'cal', first + index),
            entity: 'docUpdate',
            hhId: householdId,
            docId: 'cal',
            seq: first + index,
            update,
            by: BY,
            clientId: CLIENT,
            at: NOW,
          },
        }),
      ),
    ),
  )
  await ctx.client.send(
    new UpdateCommand({
      TableName: ctx.tableName,
      Key: documentKey(householdId, 'cal'),
      UpdateExpression:
        'SET seq = :seq, updatedAt = :at, entity = :entity, hhId = :hhId, docId = :docId, ' +
        'snapshotSeq = if_not_exists(snapshotSeq, :zero), ' +
        'schemaVersion = if_not_exists(schemaVersion, :version)',
      ExpressionAttributeValues: {
        ':seq': first + count - 1,
        ':at': NOW,
        ':entity': 'docMeta',
        ':hhId': householdId,
        ':docId': 'cal',
        ':zero': 0,
        ':version': SCHEMA_VERSION,
      },
    }),
  )
  return document
}

export function sortedTitles(events: CalendarEvent[]): string[] {
  return events.map((event) => event.title).sort()
}

export async function itemsWithPrefix(
  ctx: DbContext,
  householdId: string,
  prefix: string,
): Promise<Record<string, unknown>[]> {
  const result = await ctx.client.send(
    new QueryCommand({
      TableName: ctx.tableName,
      KeyConditionExpression: 'pk = :pk AND begins_with(sk, :prefix)',
      ExpressionAttributeValues: { ':pk': householdPartition(householdId), ':prefix': prefix },
    }),
  )
  return result.Items ?? []
}
