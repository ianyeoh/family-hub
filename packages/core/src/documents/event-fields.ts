import type { CalendarEvent } from '../domain/calendar-event'
import type { EventFieldChanges } from './document-change'

function timeFields(event: CalendarEvent): Record<string, unknown> {
  return event.allDay
    ? { startDate: event.startDate, endDate: event.endDate }
    : { startUtc: event.startUtc, endUtc: event.endUtc, tz: event.tz }
}

function sourceFields(event: CalendarEvent): Record<string, unknown> {
  const { source } = event
  return source.kind === 'google'
    ? { connectionId: source.connectionId, remoteCalendarId: source.remoteCalendarId }
    : {}
}

export function eventFields(event: CalendarEvent): Record<string, unknown> {
  return {
    title: event.title,
    allDay: event.allDay,
    memberId: event.memberId,
    location: event.location,
    notes: event.notes,
    rrule: event.recurrence?.rrule ?? '',
    sourceKind: event.source.kind,
    createdBy: event.createdBy,
    createdAt: event.createdAt,
    deleted: false,
    deletedAt: null,
    ...timeFields(event),
    ...sourceFields(event),
  }
}

export function editFields(fields: EventFieldChanges): Record<string, unknown> {
  const { recurrence, ...rest } = fields
  return recurrence === undefined ? rest : { ...rest, rrule: recurrence?.rrule ?? '' }
}
