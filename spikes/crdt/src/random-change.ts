import { generateKeyBetween } from 'fractional-indexing'
import type { Rng } from './rng.ts'
import type {
  DocumentChange,
  EventField,
  ListItemRecord,
  SharedDocument,
} from './shared-document.ts'

export interface ChangeContext {
  clientId: string
  stamp(): string
  nextId(): string
}

export function orderAt(sorted: ListItemRecord[], index: number): string {
  const lower = index > 0 ? sorted[index - 1].order : null
  let upper = index < sorted.length ? sorted[index].order : null
  if (lower !== null && upper !== null && lower >= upper) {
    upper = sorted.slice(index).find((item) => item.order > lower)?.order ?? null
  }
  return generateKeyBetween(lower, upper)
}

export function orderForMove(sorted: ListItemRecord[], itemId: string, index: number): string {
  const rest = sorted.filter((item) => item.id !== itemId)
  return orderAt(rest, Math.min(index, rest.length))
}

const titleWords = ['milk', 'eggs', 'bread', 'rice', 'soap', 'pears', 'tea', 'beans']

export function randomTitle(rng: Rng): string {
  return `${rng.pick(titleWords)}-${rng.int(100000)}`
}

export const listMix = [
  'add',
  'add',
  'rename',
  'rename',
  'tick',
  'tick',
  'untick',
  'move',
  'move',
  'delete',
  'purge',
]

export function randomListChange(
  rng: Rng,
  doc: SharedDocument,
  ctx: ChangeContext,
  mix: readonly string[] = listMix,
): DocumentChange {
  const items = doc.readListItems()
  const live = items.filter((item) => !item.deleted)
  const stamp = { by: ctx.clientId, at: ctx.stamp() }
  const kind = live.length === 0 ? 'add' : rng.pick(mix)
  if (kind === 'add') {
    const position = rng.int(items.length + 1)
    return {
      ...stamp,
      kind: 'item.add',
      itemId: ctx.nextId(),
      title: randomTitle(rng),
      order: orderAt(items, position),
    }
  }
  const target = rng.pick(live)
  switch (kind) {
    case 'rename':
      return { ...stamp, kind: 'item.rename', itemId: target.id, title: randomTitle(rng) }
    case 'tick':
      return { ...stamp, kind: 'item.tick', itemId: target.id, done: true }
    case 'untick':
      return { ...stamp, kind: 'item.tick', itemId: target.id, done: false }
    case 'move':
      return {
        ...stamp,
        kind: 'item.move',
        itemId: target.id,
        order: orderForMove(items, target.id, rng.int(items.length)),
      }
    case 'delete':
      return { ...stamp, kind: 'item.delete', itemId: target.id }
    default:
      return { ...stamp, kind: 'item.purge', itemId: target.id }
  }
}

export const eventMix = [
  'add',
  'title',
  'title',
  'location',
  'notes',
  'time',
  'exdate',
  'override',
  'delete',
  'rrule',
]

export function isoDay(base: number, offsetDays: number, hour: number): string {
  return new Date(Date.UTC(2027, 0, 1 + base + offsetDays, hour)).toISOString()
}

export function randomEventChange(
  rng: Rng,
  doc: SharedDocument,
  ctx: ChangeContext,
  mix: readonly string[] = eventMix,
): DocumentChange {
  const events = doc.readCalendarEvents().filter((event) => !event.deleted)
  const stamp = { by: ctx.clientId, at: ctx.stamp() }
  const kind = events.length === 0 ? 'add' : rng.pick(mix)
  if (kind === 'add') {
    const day = rng.int(300)
    return {
      ...stamp,
      kind: 'event.add',
      eventId: ctx.nextId(),
      event: {
        title: randomTitle(rng),
        startUtc: isoDay(day, 0, 9),
        endUtc: isoDay(day, 0, 10),
        rrule: rng.chance(0.4) ? 'FREQ=WEEKLY' : '',
      },
    }
  }
  const target = rng.pick(events)
  const setField = (field: EventField, value: string | boolean | null): DocumentChange => ({
    ...stamp,
    kind: 'event.setField',
    eventId: target.id,
    field,
    value,
  })
  switch (kind) {
    case 'title':
      return setField('title', randomTitle(rng))
    case 'location':
      return setField('location', randomTitle(rng))
    case 'notes':
      return setField('notes', randomTitle(rng))
    case 'rrule':
      return setField('rrule', rng.pick(['', 'FREQ=DAILY', 'FREQ=WEEKLY;BYDAY=MO']))
    case 'time': {
      const day = rng.int(300)
      return setField('startUtc', isoDay(day, 0, 8 + rng.int(8)))
    }
    case 'exdate':
      return {
        ...stamp,
        kind: 'event.addExdate',
        eventId: target.id,
        key: isoDay(rng.int(60), 0, 9),
      }
    case 'override':
      return {
        ...stamp,
        kind: 'event.setOverride',
        eventId: target.id,
        key: isoDay(rng.int(60), 0, 9),
        fields: rng.chance(0.5)
          ? { startUtc: isoDay(rng.int(60), 0, 10) }
          : { title: randomTitle(rng), notes: 'moved' },
      }
    default:
      return setField('deleted', true)
  }
}
