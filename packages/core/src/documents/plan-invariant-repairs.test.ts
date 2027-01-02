import { describe, expect, it } from 'vitest'
import { buildCalendarEvent } from '../testing/build-calendar-event'
import { MEMBER_A, openCopy } from '../testing/document-copies'
import { checkDocumentInvariants } from './check-document-invariants'
import { planInvariantRepairs } from './plan-invariant-repairs'
import type { SharedDocument } from './shared-document'

const event = buildCalendarEvent()

function docWithEvent(): SharedDocument {
  const doc = openCopy('cal', 'cli_a', MEMBER_A)
  doc.applyLocalChange({ kind: 'event.create', event })
  return doc
}

function copyOf(doc: SharedDocument): SharedDocument {
  const copy = openCopy('cal', 'cli_b', MEMBER_A)
  copy.applyRemoteUpdate(doc.encodeState())
  return copy
}

describe('F185 invariant repairs', () => {
  it('restores the previous end when an edit moved the end before the start', () => {
    const before = docWithEvent()
    const after = copyOf(before)
    after.applyLocalChange({
      kind: 'event.edit',
      eventId: event.id,
      fields: { endUtc: '2026-01-02T08:00:00.000Z' },
    })

    const changes = planInvariantRepairs({ before, after })

    expect(changes).toEqual([
      { kind: 'event.edit', eventId: event.id, fields: { endUtc: event.endUtc } },
    ])
  })

  it('restores the previous start when an edit moved the start after the end', () => {
    const before = docWithEvent()
    const after = copyOf(before)
    after.applyLocalChange({
      kind: 'event.edit',
      eventId: event.id,
      fields: { startUtc: '2026-01-02T11:00:00.000Z' },
    })

    const changes = planInvariantRepairs({ before, after })

    expect(changes).toEqual([
      { kind: 'event.edit', eventId: event.id, fields: { startUtc: event.startUtc } },
    ])
  })

  it('moves the end one hour after the start when the event had no valid previous range', () => {
    const before = openCopy('cal', 'cli_a', MEMBER_A)
    const after = openCopy('cal', 'cli_b', MEMBER_A)
    after.applyLocalChange({
      kind: 'event.create',
      event: buildCalendarEvent({ endUtc: '2026-01-02T08:00:00.000Z' }),
    })

    const changes = planInvariantRepairs({ before, after })

    expect(changes).toEqual([
      { kind: 'event.edit', eventId: event.id, fields: { endUtc: '2026-01-02T10:00:00.000Z' } },
    ])
  })

  it('clamps the end when restoring the changed end would still leave the range broken', () => {
    const before = docWithEvent()
    before.applyLocalChange({
      kind: 'event.edit',
      eventId: event.id,
      fields: { startUtc: '2026-01-02T11:00:00.000Z' },
    })
    const after = copyOf(before)
    after.applyLocalChange({
      kind: 'event.edit',
      eventId: event.id,
      fields: { endUtc: '2026-01-02T08:00:00.000Z' },
    })

    const changes = planInvariantRepairs({ before, after })

    expect(changes).toEqual([
      { kind: 'event.edit', eventId: event.id, fields: { endUtc: '2026-01-02T12:00:00.000Z' } },
    ])
  })

  it('clamps the end date when a timed event switches to all-day with a broken range', () => {
    const before = docWithEvent()
    const after = copyOf(before)
    after.applyLocalChange({
      kind: 'event.edit',
      eventId: event.id,
      fields: { allDay: true, startDate: '2026-01-05', endDate: '2026-01-04' },
    })

    const changes = planInvariantRepairs({ before, after })

    expect(changes).toEqual([
      { kind: 'event.edit', eventId: event.id, fields: { endDate: '2026-01-05' } },
    ])
  })

  it('clamps the end when an all-day event switches to timed with a broken range', () => {
    const before = docWithEvent()
    before.applyLocalChange({
      kind: 'event.edit',
      eventId: event.id,
      fields: { allDay: true, startDate: '2026-01-02', endDate: '2026-01-03' },
    })
    const after = copyOf(before)
    after.applyLocalChange({
      kind: 'event.edit',
      eventId: event.id,
      fields: {
        allDay: false,
        startUtc: '2026-01-02T11:00:00.000Z',
        endUtc: '2026-01-02T08:00:00.000Z',
        tz: 'Australia/Sydney',
      },
    })

    const changes = planInvariantRepairs({ before, after })

    expect(changes).toEqual([
      { kind: 'event.edit', eventId: event.id, fields: { endUtc: '2026-01-02T12:00:00.000Z' } },
    ])
  })

  it('leaves a repaired document with no violation', () => {
    const before = docWithEvent()
    const after = copyOf(before)
    after.applyLocalChange({
      kind: 'event.edit',
      eventId: event.id,
      fields: { endUtc: '2026-01-02T08:00:00.000Z' },
    })

    for (const change of planInvariantRepairs({ before, after })) after.applyLocalChange(change)

    expect(checkDocumentInvariants({ after })).toEqual({ ok: true })
  })

  it('plans nothing for a valid document', () => {
    const before = docWithEvent()

    expect(planInvariantRepairs({ before, after: copyOf(before) })).toEqual([])
  })
})
