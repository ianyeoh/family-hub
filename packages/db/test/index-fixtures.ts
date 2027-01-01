import { PutCommand } from '@aws-sdk/lib-dynamodb'
import {
  checkDocumentChange,
  createIdGenerator,
  toEventId,
  type CheckDocumentChangeResult,
  type DocumentChange,
  type EventId,
  type OriginRange,
  type SharedDocument,
} from '@family-hub/core'
import { adult, buildCalendarEvent, indexOf, noExisting } from '@family-hub/core/testing'
import {
  appendDocumentUpdate,
  lookupOriginRanges,
  originRangeKey,
  type DbContext,
} from '../src/index'
import { toOriginRangeItem } from '../src/mappers/origin-range-mapper'
import { itemsWithPrefix, openCalendar } from './compaction-fixtures'
import { BY, CLIENT, NOW } from './document-fixtures'

const generator = createIdGenerator({ now: () => NOW }, Math.random)

export function checkAgainstIndex(
  ctx: DbContext,
  householdId: string,
  update: Uint8Array,
): Promise<CheckDocumentChangeResult> {
  return checkDocumentChange({
    principal: adult,
    update,
    lookupOrigins: (ids) => lookupOriginRanges(ctx, householdId, { docId: 'cal' }, ids),
    lookupExisting: noExisting,
  })
}

export async function appendChange(
  ctx: DbContext,
  householdId: string,
  document: SharedDocument,
  change: DocumentChange,
): Promise<void> {
  const update = document.applyLocalChange(change)
  const checked = await checkAgainstIndex(ctx, householdId, update)
  if (!checked.ok) throw new Error(checked.reason)
  await appendDocumentUpdate(ctx, householdId, {
    docId: 'cal',
    update,
    by: BY,
    clientId: CLIENT,
    at: NOW,
    newRanges: checked.newRanges,
  })
}

export interface SeededCalendar {
  document: SharedDocument
  ids: EventId[]
  ranges: OriginRange[]
}

async function appendFast(
  ctx: DbContext,
  householdId: string,
  seeded: SeededCalendar,
  change: DocumentChange,
): Promise<void> {
  const update = seeded.document.applyLocalChange(change)
  const checked = await checkDocumentChange({
    principal: adult,
    update,
    lookupOrigins: indexOf(seeded.ranges),
    lookupExisting: noExisting,
  })
  if (!checked.ok) throw new Error(checked.reason)
  seeded.ranges.push(...checked.newRanges)
  await appendDocumentUpdate(ctx, householdId, {
    docId: 'cal',
    update,
    by: BY,
    clientId: CLIENT,
    at: NOW,
    newRanges: [],
  })
}

async function storeRanges(
  ctx: DbContext,
  householdId: string,
  ranges: OriginRange[],
): Promise<void> {
  await Promise.all(
    ranges.map((range) =>
      ctx.client.send(
        new PutCommand({
          TableName: ctx.tableName,
          Item: {
            ...originRangeKey(householdId, 'cal', range.client, range.clock),
            ...toOriginRangeItem(householdId, 'cal', range),
          },
        }),
      ),
    ),
  )
}

export async function seedCalendar(
  ctx: DbContext,
  householdId: string,
  events: number,
  renames = 0,
): Promise<SeededCalendar> {
  const seeded: SeededCalendar = { document: openCalendar(), ids: [], ranges: [] }
  for (let index = 0; index < events; index += 1) {
    const id = toEventId(generator.newId('evt'))
    seeded.ids.push(id)
    const event = buildCalendarEvent({ id, title: `e${String(index)}` })
    await appendFast(ctx, householdId, seeded, { kind: 'event.create', event })
  }
  for (let round = 0; round < renames; round += 1) {
    const eventId = seeded.ids[round % seeded.ids.length]
    if (eventId === undefined) throw new Error('no events')
    const fields = { title: `r${String(round)}` }
    await appendFast(ctx, householdId, seeded, { kind: 'event.edit', eventId, fields })
  }
  await storeRanges(ctx, householdId, seeded.ranges)
  return seeded
}

export async function indexItems(
  ctx: DbContext,
  householdId: string,
): Promise<Record<string, unknown>[]> {
  return itemsWithPrefix(ctx, householdId, 'YR#cal#')
}

export function withoutTtl(items: Record<string, unknown>[]): Record<string, unknown>[] {
  return items.filter((item) => item['ttl'] === undefined)
}
