import { QueryCommand } from '@aws-sdk/lib-dynamodb'
import {
  createIdGenerator,
  createSharedDocument,
  toEventId,
  type CalendarEvent,
  type SharedDocument,
} from '@family-hub/core'
import { buildCalendarEvent } from '@family-hub/core/testing'
import { appendDocumentUpdate, householdPartition, type DbContext } from '../src/index'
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
  for (let index = 0; index < count; index += 1) {
    const event = buildCalendarEvent({
      id: toEventId(generator.newId('evt')),
      title: `e${String(index)}`,
    })
    const update = document.applyLocalChange({ kind: 'event.create', event })
    await appendDocumentUpdate(ctx, householdId, {
      docId: 'cal',
      update,
      by: BY,
      clientId: CLIENT,
      at: NOW,
      newRanges: [],
    })
  }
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
