import type { CalendarEvent } from '../domain/calendar-event'
import { checkDocumentInvariants } from './check-document-invariants'
import type { DocumentChange, EventFieldChanges } from './document-change'
import { clampedEnd, isEndBeforeStartAfter } from './event-range'
import type { SharedDocument } from './shared-document'

type EventEdit = Extract<DocumentChange, { kind: 'event.edit' }>

function changedRangeFields(previous: CalendarEvent, current: CalendarEvent): EventFieldChanges {
  if (previous.allDay !== current.allDay) return {}
  if (previous.allDay && current.allDay) {
    return {
      ...(previous.startDate === current.startDate ? {} : { startDate: previous.startDate }),
      ...(previous.endDate === current.endDate ? {} : { endDate: previous.endDate }),
    }
  }
  if (previous.allDay || current.allDay) return {}
  return {
    ...(previous.startUtc === current.startUtc ? {} : { startUtc: previous.startUtc }),
    ...(previous.endUtc === current.endUtc ? {} : { endUtc: previous.endUtc }),
  }
}

function restoresValidRange(current: CalendarEvent, fields: EventFieldChanges): boolean {
  if (Object.keys(fields).length === 0) return false
  return !isEndBeforeStartAfter(current, fields)
}

function repairFields(
  previous: CalendarEvent | undefined,
  current: CalendarEvent,
): EventFieldChanges {
  const restored = previous ? changedRangeFields(previous, current) : {}
  return restoresValidRange(current, restored) ? restored : clampedEnd(current)
}

export function planInvariantRepairs(input: {
  before: SharedDocument
  after: SharedDocument
}): EventEdit[] {
  const checked = checkDocumentInvariants({ after: input.after })
  if (checked.ok) return []
  const previous = new Map(input.before.readCalendarEvents().map((event) => [event.id, event]))
  const current = new Map(input.after.readCalendarEvents().map((event) => [event.id, event]))
  return checked.violations.flatMap(({ eventId }) => {
    const event = current.get(eventId)
    if (!event) return []
    return [{ kind: 'event.edit', eventId, fields: repairFields(previous.get(eventId), event) }]
  })
}
