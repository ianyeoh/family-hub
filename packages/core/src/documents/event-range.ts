import type { CalendarEvent } from '../domain/calendar-event'
import type { EventFieldChanges } from './document-change'

const DEFAULT_TIMED_DURATION_MS = 60 * 60 * 1000

interface EventRange {
  allDay: boolean
  start: string
  end: string
}

function rangeOf(event: CalendarEvent): EventRange {
  return event.allDay
    ? { allDay: true, start: event.startDate, end: event.endDate }
    : { allDay: false, start: event.startUtc, end: event.endUtc }
}

function isBroken(range: EventRange): boolean {
  if (range.allDay) return range.end < range.start
  return Date.parse(range.end) <= Date.parse(range.start)
}

export function isEndBeforeStart(event: CalendarEvent): boolean {
  return isBroken(rangeOf(event))
}

export function isEndBeforeStartAfter(event: CalendarEvent, fields: EventFieldChanges): boolean {
  const range = rangeOf(event)
  return isBroken({
    allDay: range.allDay,
    start: fields.startDate ?? fields.startUtc ?? range.start,
    end: fields.endDate ?? fields.endUtc ?? range.end,
  })
}

export function clampedEnd(event: CalendarEvent): EventFieldChanges {
  if (event.allDay) return { endDate: event.startDate }
  return { endUtc: new Date(Date.parse(event.startUtc) + DEFAULT_TIMED_DURATION_MS).toISOString() }
}
