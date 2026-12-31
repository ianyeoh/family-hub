export type Scalar = string | number | boolean | null

export type DocumentKind = 'list' | 'calendar'

export type Library = 'yjs' | 'loro'

export interface Stamp {
  by: string
  at: string
}

export interface ListItemRecord {
  id: string
  title: string
  done: boolean
  doneBy: string | null
  doneAt: string | null
  order: string
  notes: string
  createdBy: string
  createdAt: string
  lastChangedBy: string
  lastChangedAt: string
  deleted: boolean
  deletedAt: string | null
}

export interface EventOverride {
  [field: string]: Scalar
}

export interface CalendarEventRecord {
  id: string
  title: string
  allDay: boolean
  startUtc: string
  endUtc: string
  tz: string
  location: string
  notes: string
  rrule: string
  createdBy: string
  createdAt: string
  lastChangedBy: string
  lastChangedAt: string
  deleted: boolean
  deletedAt: string | null
  exdates: string[]
  overrides: Record<string, EventOverride>
}

export type EventField =
  | 'title'
  | 'allDay'
  | 'startUtc'
  | 'endUtc'
  | 'tz'
  | 'location'
  | 'notes'
  | 'rrule'
  | 'deleted'
  | 'deletedAt'

export interface EventInit {
  title: string
  startUtc: string
  endUtc: string
  allDay?: boolean
  tz?: string
  location?: string
  notes?: string
  rrule?: string
}

export type DocumentChange = Stamp &
  (
    | { kind: 'item.add'; itemId: string; title: string; order: string; notes?: string }
    | { kind: 'item.rename'; itemId: string; title: string }
    | { kind: 'item.tick'; itemId: string; done: boolean }
    | { kind: 'item.move'; itemId: string; order: string }
    | { kind: 'item.delete'; itemId: string }
    | { kind: 'item.purge'; itemId: string }
    | { kind: 'event.add'; eventId: string; event: EventInit }
    | { kind: 'event.setField'; eventId: string; field: EventField; value: Scalar }
    | { kind: 'event.addExdate'; eventId: string; key: string }
    | { kind: 'event.setOverride'; eventId: string; key: string; fields: EventOverride }
  )

export interface SharedDocument {
  applyLocalChange(change: DocumentChange): Uint8Array
  applyRemoteUpdate(update: Uint8Array): void
  encodeState(): Uint8Array
  readCalendarEvents(): CalendarEventRecord[]
  readListItems(): ListItemRecord[]
}

export interface CreateOptions {
  kind: DocumentKind
  peer: number
  state?: Uint8Array
}
