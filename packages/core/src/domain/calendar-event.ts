import type { ConnectionId } from './connection-id'
import type { IsoInstant } from './clock'
import type { EventId } from './event-id'
import type { MemberId } from './ids'
import type { LocalDate } from './local-date'
import type { TimeZoneId } from './time-zone-id'

export type EventSource =
  | { kind: 'native' }
  | { kind: 'google'; connectionId: ConnectionId; remoteCalendarId: string }

export type ReminderOffsetMinutes = 0 | 15 | 60 | 1440

export interface ReminderRule {
  id: string
  offsetMinutes: ReminderOffsetMinutes
  memberIds: MemberId[]
}

export interface EventOverride {
  title?: string
  startUtc?: IsoInstant
  endUtc?: IsoInstant
  startDate?: LocalDate
  endDate?: LocalDate
  location?: string
  notes?: string
}

export interface Recurrence {
  rrule: string
  exdates: string[]
  overrides: Record<string, EventOverride>
}

interface CalendarEventBase {
  id: EventId
  title: string
  memberId: MemberId | null
  location: string
  notes: string
  recurrence: Recurrence | null
  reminders: ReminderRule[]
  source: EventSource
  createdBy: MemberId
  createdAt: IsoInstant
  lastChangedBy: MemberId | null
  lastChangedAt: IsoInstant
  deleted: boolean
  deletedAt: IsoInstant | null
}

export interface TimedEvent extends CalendarEventBase {
  allDay: false
  startUtc: IsoInstant
  endUtc: IsoInstant
  tz: TimeZoneId
}

export interface AllDayEvent extends CalendarEventBase {
  allDay: true
  startDate: LocalDate
  endDate: LocalDate
}

export type CalendarEvent = TimedEvent | AllDayEvent
