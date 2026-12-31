import * as Y from 'yjs'
import { describe, expect, it } from 'vitest'
import { buildCalendarEvent } from '../testing/build-calendar-event'
import { adult, create, eventId, indexOf, noExisting } from '../testing/check-fixtures'
import { MEMBER_A, MEMBER_B, openCopy } from '../testing/document-copies'
import { eventEntry, rawChange } from './raw-document-edit'
import { checkDocumentChange } from './check-document-change'

describe('checkDocumentChange protected writes', () => {
  it('refuses a change that rewrites createdBy', async () => {
    const doc = openCopy('cal', 'cli_a', MEMBER_A)
    const ranges = await create(doc, adult, { kind: 'event.create', event: buildCalendarEvent() })
    const update = rawChange(doc, (raw) => {
      eventEntry(raw).set('createdBy', MEMBER_B)
    })

    const result = await checkDocumentChange({
      principal: adult,
      update,
      lookupOrigins: indexOf(ranges),
      lookupExisting: noExisting,
    })

    expect(result).toEqual({ ok: false, reason: 'protected_field' })
  })

  it('refuses a first write to a protected field of an existing event', async () => {
    const doc = openCopy('cal', 'cli_a', MEMBER_A)
    const ranges = await create(doc, adult, { kind: 'event.create', event: buildCalendarEvent() })
    const update = rawChange(doc, (raw) => {
      eventEntry(raw).set('id', 'evt_other')
    })

    const result = await checkDocumentChange({
      principal: adult,
      update,
      lookupOrigins: indexOf(ranges),
      lookupExisting: noExisting,
    })

    expect(result).toEqual({ ok: false, reason: 'protected_field' })
  })

  it('refuses a replacement of a whole event entry', async () => {
    const doc = openCopy('cal', 'cli_a', MEMBER_A)
    const ranges = await create(doc, adult, { kind: 'event.create', event: buildCalendarEvent() })
    const update = rawChange(doc, (raw) => {
      raw.getMap('events').set(eventId, new Y.Map())
    })

    const result = await checkDocumentChange({
      principal: adult,
      update,
      lookupOrigins: indexOf(ranges),
      lookupExisting: noExisting,
    })

    expect(result).toEqual({ ok: false, reason: 'protected_field' })
  })

  it('refuses a delete-set entry for an event', async () => {
    const doc = openCopy('cal', 'cli_a', MEMBER_A)
    const ranges = await create(doc, adult, { kind: 'event.create', event: buildCalendarEvent() })
    const update = rawChange(doc, (raw) => {
      raw.getMap('events').delete(eventId)
    })

    const result = await checkDocumentChange({
      principal: adult,
      update,
      lookupOrigins: indexOf(ranges),
      lookupExisting: noExisting,
    })

    expect(result).toEqual({ ok: false, reason: 'delete_not_allowed' })
  })

  it('refuses an origin that has no index range', async () => {
    const doc = openCopy('cal', 'cli_a', MEMBER_A)
    await create(doc, adult, { kind: 'event.create', event: buildCalendarEvent() })

    const result = await checkDocumentChange({
      principal: adult,
      update: doc.applyLocalChange({ kind: 'event.edit', eventId, fields: { title: 'x' } }),
      lookupOrigins: indexOf([]),
      lookupExisting: noExisting,
    })

    expect(result).toEqual({ ok: false, reason: 'unknown_origin' })
  })
})
