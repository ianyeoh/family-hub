import type {
  CalendarEventRecord,
  DocumentChange,
  ListItemRecord,
  Scalar,
} from './shared-document.ts'

export type Path = string[]

export interface Plan {
  requires: Path | null
  ensure: Path[]
  puts: [Path, Scalar][]
  removes: Path[]
}

const stampPuts = (base: Path, by: string, at: string): [Path, Scalar][] =>
  process.env.NO_STAMPS
    ? []
    : [
        [[...base, 'lastChangedBy'], by],
        [[...base, 'lastChangedAt'], at],
      ]

export function planChange(change: DocumentChange): Plan {
  const { by, at } = change
  switch (change.kind) {
    case 'item.add': {
      const base = ['items', change.itemId]
      return {
        requires: null,
        ensure: [base],
        puts: [
          [[...base, 'title'], change.title],
          [[...base, 'done'], false],
          [[...base, 'doneBy'], null],
          [[...base, 'doneAt'], null],
          [[...base, 'order'], change.order],
          [[...base, 'notes'], change.notes ?? ''],
          [[...base, 'createdBy'], by],
          [[...base, 'createdAt'], at],
          [[...base, 'deleted'], false],
          [[...base, 'deletedAt'], null],
          ...stampPuts(base, by, at),
        ],
        removes: [],
      }
    }
    case 'item.rename': {
      const base = ['items', change.itemId]
      return {
        requires: base,
        ensure: [],
        puts: [[[...base, 'title'], change.title], ...stampPuts(base, by, at)],
        removes: [],
      }
    }
    case 'item.tick': {
      const base = ['items', change.itemId]
      return {
        requires: base,
        ensure: [],
        puts: [
          [[...base, 'done'], change.done],
          [[...base, 'doneBy'], change.done ? by : null],
          [[...base, 'doneAt'], change.done ? at : null],
          ...stampPuts(base, by, at),
        ],
        removes: [],
      }
    }
    case 'item.move': {
      const base = ['items', change.itemId]
      return {
        requires: base,
        ensure: [],
        puts: [[[...base, 'order'], change.order], ...stampPuts(base, by, at)],
        removes: [],
      }
    }
    case 'item.delete': {
      const base = ['items', change.itemId]
      return {
        requires: base,
        ensure: [],
        puts: [
          [[...base, 'deleted'], true],
          [[...base, 'deletedAt'], at],
          ...stampPuts(base, by, at),
        ],
        removes: [],
      }
    }
    case 'item.purge':
      return {
        requires: ['items', change.itemId],
        ensure: [],
        puts: [],
        removes: [['items', change.itemId]],
      }
    case 'event.add': {
      const base = ['events', change.eventId]
      const e = change.event
      return {
        requires: null,
        ensure: [base, [...base, 'exdates'], [...base, 'overrides']],
        puts: [
          [[...base, 'title'], e.title],
          [[...base, 'allDay'], e.allDay ?? false],
          [[...base, 'startUtc'], e.startUtc],
          [[...base, 'endUtc'], e.endUtc],
          [[...base, 'tz'], e.tz ?? 'UTC'],
          [[...base, 'location'], e.location ?? ''],
          [[...base, 'notes'], e.notes ?? ''],
          [[...base, 'rrule'], e.rrule ?? ''],
          [[...base, 'createdBy'], by],
          [[...base, 'createdAt'], at],
          [[...base, 'deleted'], false],
          [[...base, 'deletedAt'], null],
          ...stampPuts(base, by, at),
        ],
        removes: [],
      }
    }
    case 'event.setField': {
      const base = ['events', change.eventId]
      return {
        requires: base,
        ensure: [],
        puts: [[[...base, change.field], change.value], ...stampPuts(base, by, at)],
        removes: [],
      }
    }
    case 'event.addExdate': {
      const base = ['events', change.eventId]
      return {
        requires: base,
        ensure: [],
        puts: [[[...base, 'exdates', change.key], true], ...stampPuts(base, by, at)],
        removes: [],
      }
    }
    case 'event.setOverride': {
      const base = ['events', change.eventId]
      const slot = [...base, 'overrides', change.key]
      return {
        requires: base,
        ensure: [slot],
        puts: [
          ...Object.entries(change.fields).map(([field, value]): [Path, Scalar] => [
            [...slot, field],
            value,
          ]),
          ...stampPuts(base, by, at),
        ],
        removes: [],
      }
    }
  }
}

type Json = Record<string, unknown>

const compareOrder = (a: { order: string; id: string }, b: { order: string; id: string }) =>
  a.order < b.order ? -1 : a.order > b.order ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0

export function itemsFromJson(items: Json | undefined): ListItemRecord[] {
  return Object.entries(items ?? {})
    .map(([id, raw]) => ({ id, ...(raw as Omit<ListItemRecord, 'id'>) }))
    .sort(compareOrder)
}

export function eventsFromJson(events: Json | undefined): CalendarEventRecord[] {
  return Object.entries(events ?? {})
    .map(([id, raw]) => {
      const { exdates, overrides, ...rest } = raw as Json
      return {
        id,
        ...(rest as Omit<CalendarEventRecord, 'id' | 'exdates' | 'overrides'>),
        exdates: Object.keys((exdates as Json | undefined) ?? {}).sort(),
        overrides: (overrides ?? {}) as CalendarEventRecord['overrides'],
      }
    })
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
}
