import type * as Y from 'yjs'
import type { CalendarEvent, EventSource, Recurrence, TimedEvent } from '../domain/calendar-event'
import { toConnectionId } from '../domain/connection-id'
import { toEventId } from '../domain/event-id'
import {
  readBoolean,
  readMember,
  readNullableMember,
  readNullableString,
  readString,
} from './field-readers'

function readRecurrence(entry: Y.Map<unknown>): Recurrence | null {
  const rrule = readString(entry, 'rrule')
  return rrule === '' ? null : { rrule, exdates: [], overrides: {} }
}

function readSource(entry: Y.Map<unknown>): EventSource {
  return readString(entry, 'sourceKind') === 'google'
    ? {
        kind: 'google',
        connectionId: toConnectionId(readString(entry, 'connectionId')),
        remoteCalendarId: readString(entry, 'remoteCalendarId'),
      }
    : { kind: 'native' }
}

type EventBase = Omit<TimedEvent, 'allDay' | 'startUtc' | 'endUtc' | 'tz'>

function readBase(id: string, entry: Y.Map<unknown>): EventBase {
  return {
    id: toEventId(id),
    title: readString(entry, 'title'),
    memberId: readNullableMember(entry, 'memberId'),
    location: readString(entry, 'location'),
    notes: readString(entry, 'notes'),
    recurrence: readRecurrence(entry),
    reminders: [],
    source: readSource(entry),
    createdBy: readMember(entry, 'createdBy'),
    createdAt: readString(entry, 'createdAt'),
    lastChangedBy: readNullableMember(entry, 'lastChangedBy'),
    lastChangedAt: readString(entry, 'lastChangedAt'),
    deleted: readBoolean(entry, 'deleted'),
    deletedAt: readNullableString(entry, 'deletedAt'),
  }
}

export function readEvent(id: string, entry: Y.Map<unknown>): CalendarEvent {
  const base = readBase(id, entry)
  return readBoolean(entry, 'allDay')
    ? {
        ...base,
        allDay: true,
        startDate: readString(entry, 'startDate'),
        endDate: readString(entry, 'endDate'),
      }
    : {
        ...base,
        allDay: false,
        startUtc: readString(entry, 'startUtc'),
        endUtc: readString(entry, 'endUtc'),
        tz: readString(entry, 'tz'),
      }
}
