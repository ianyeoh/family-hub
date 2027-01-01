import * as Y from 'yjs'
import { describe, expect, it } from 'vitest'
import { buildCalendarEvent } from '../testing/build-calendar-event'
import { adult, child, create, eventId, indexOf, noExisting } from '../testing/check-fixtures'
import { MEMBER_A, MEMBER_B, openCopy } from '../testing/document-copies'
import { eventEntry, rawChange } from './raw-document-edit'
import { checkDocumentChange } from './check-document-change'

describe('checkDocumentChange returned ranges', () => {
  it('returns index ranges owned by the creator for a new event', async () => {
    const doc = openCopy('cal', 'cli_a', MEMBER_A)

    const ranges = await create(doc, child, { kind: 'event.create', event: buildCalendarEvent() })

    expect(ranges.length).toBeGreaterThan(0)
    expect(ranges.every((range) => range.owner === MEMBER_B && range.eventId === eventId)).toBe(
      true,
    )
    expect(ranges.flatMap((range) => range.fields)).toContain('title')
  })

  it('keeps the event owner on ranges written by an editor', async () => {
    const doc = openCopy('cal', 'cli_a', MEMBER_A)
    const ranges = await create(doc, child, { kind: 'event.create', event: buildCalendarEvent() })

    const result = await checkDocumentChange({
      principal: adult,
      update: doc.applyLocalChange({ kind: 'event.edit', eventId, fields: { title: 'x' } }),
      lookupOrigins: indexOf(ranges),
      lookupExisting: noExisting,
    })

    expect(result.ok && result.newRanges.every((range) => range.owner === MEMBER_B)).toBe(true)
  })

  it('lets a first write to a nested field of an existing event follow the edit rule', async () => {
    const doc = openCopy('cal', 'cli_a', MEMBER_A)
    const ranges = await create(doc, adult, {
      kind: 'event.create',
      event: buildCalendarEvent(),
    })
    const update = rawChange(doc, (raw) => {
      raw.transact(() => {
        const exdates = new Y.Map<unknown>()
        eventEntry(raw).set('exdates', exdates)
        exdates.set('2026-03-01', true)
      })
    })

    const allowed = await checkDocumentChange({
      principal: adult,
      update,
      lookupOrigins: indexOf(ranges),
      lookupExisting: noExisting,
    })
    const refused = await checkDocumentChange({
      principal: child,
      update,
      lookupOrigins: indexOf(ranges),
      lookupExisting: noExisting,
    })

    expect(allowed.ok).toBe(true)
    expect(refused).toEqual({ ok: false, reason: 'not_permitted' })
  })

  it('handles an update that sets one field several times', async () => {
    const doc = openCopy('cal', 'cli_a', MEMBER_A)
    const ranges = await create(doc, adult, { kind: 'event.create', event: buildCalendarEvent() })
    const update = rawChange(doc, (raw) => {
      raw.transact(() => {
        eventEntry(raw).set('title', 'one')
        eventEntry(raw).set('title', 'two')
        eventEntry(raw).set('title', 'three')
      })
    })

    const result = await checkDocumentChange({
      principal: adult,
      update,
      lookupOrigins: indexOf(ranges),
      lookupExisting: noExisting,
    })

    expect(result.ok).toBe(true)
  })

  it('ignores a range that does not cover the origin', async () => {
    const doc = openCopy('cal', 'cli_a', MEMBER_A)
    const ranges = await create(doc, adult, { kind: 'event.create', event: buildCalendarEvent() })
    const misleading = ranges.map((range) => ({ ...range, clock: range.clock + 1000 }))

    const result = await checkDocumentChange({
      principal: adult,
      update: doc.applyLocalChange({ kind: 'event.edit', eventId, fields: { title: 'x' } }),
      lookupOrigins: (ids) => Promise.resolve(ids.map(() => misleading[0] ?? null)),
      lookupExisting: noExisting,
    })

    expect(result).toEqual({ ok: false, reason: 'unknown_origin' })
  })
})
