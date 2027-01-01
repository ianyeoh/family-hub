import { describe, expect, it } from 'vitest'
import type { CalendarEvent } from '../domain/calendar-event'
import { buildCalendarEvent } from '../testing/build-calendar-event'
import { MEMBER_A, buildAllDayEvent, openCopy } from '../testing/document-copies'
import { checkDocumentInvariants } from './check-document-invariants'
import type { SharedDocument } from './shared-document'

function calendarWith(event: CalendarEvent): SharedDocument {
  const doc = openCopy('cal', 'cli_a', MEMBER_A)
  doc.applyLocalChange({ kind: 'event.create', event })
  return doc
}

function allDayEvent(startDate: string, endDate: string): CalendarEvent {
  return buildAllDayEvent({ startDate, endDate })
}

describe('F185 document invariants', () => {
  it('refuses a timed event with endUtc not after startUtc', () => {
    const event = buildCalendarEvent({
      startUtc: '2026-01-02T09:00:00.000Z',
      endUtc: '2026-01-02T09:00:00.000Z',
    })

    const result = checkDocumentInvariants({ after: calendarWith(event) })

    expect(result).toEqual({
      ok: false,
      violations: [{ eventId: event.id, code: 'end_before_start' }],
    })
  })

  it('refuses an all-day event with endDate before startDate', () => {
    const event = allDayEvent('2026-01-05', '2026-01-04')

    const result = checkDocumentInvariants({ after: calendarWith(event) })

    expect(result).toEqual({
      ok: false,
      violations: [{ eventId: event.id, code: 'end_before_start' }],
    })
  })

  it('accepts an all-day event that starts and ends on the same date', () => {
    const result = checkDocumentInvariants({
      after: calendarWith(allDayEvent('2026-01-05', '2026-01-05')),
    })

    expect(result).toEqual({ ok: true })
  })

  it('accepts an end that moves after a start edited in a separate update', () => {
    const event = buildCalendarEvent()
    const doc = calendarWith(event)
    doc.applyLocalChange({
      kind: 'event.edit',
      eventId: event.id,
      fields: { startUtc: '2026-01-03T09:00:00.000Z' },
    })
    doc.applyLocalChange({
      kind: 'event.edit',
      eventId: event.id,
      fields: { endUtc: '2026-01-03T10:00:00.000Z' },
    })

    expect(checkDocumentInvariants({ after: doc })).toEqual({ ok: true })
  })

  it('ignores a deleted event whose range is broken', () => {
    const event = buildCalendarEvent({ endUtc: '2026-01-01T00:00:00.000Z' })
    const doc = calendarWith(event)
    doc.applyLocalChange({ kind: 'event.delete', eventId: event.id })

    expect(checkDocumentInvariants({ after: doc })).toEqual({ ok: true })
  })

  it('accepts a list document', () => {
    expect(
      checkDocumentInvariants({ after: openCopy('lst_01HZX3K9M2Q7R8S5T6V0W1XY2Z', 'c', MEMBER_A) }),
    ).toEqual({
      ok: true,
    })
  })
})
