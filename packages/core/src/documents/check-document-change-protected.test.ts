import * as Y from 'yjs'
import { describe, expect, it } from 'vitest'
import { buildCalendarEvent } from '../testing/build-calendar-event'
import { admin, create, eventId, indexOf, noExisting } from '../testing/check-fixtures'
import { MEMBER_A, openCopy } from '../testing/document-copies'
import { rawChange } from '../testing/raw-document-edit'
import { checkDocumentChange } from './check-document-change'

describe('checkDocumentChange protected writes', () => {
  it('refuses a replacement of a whole event entry', async () => {
    const doc = openCopy('cal', 'cli_a', MEMBER_A)
    const ranges = await create(doc, admin, { kind: 'event.create', event: buildCalendarEvent() })
    const update = rawChange(doc, (raw) => {
      raw.getMap('events').set(eventId, new Y.Map())
    })

    const result = await checkDocumentChange({
      principal: admin,
      update,
      lookupOrigins: indexOf(ranges),
      lookupExisting: noExisting,
    })

    expect(result).toEqual({ ok: false, reason: 'protected_field' })
  })

  it('refuses a delete-set entry for an event', async () => {
    const doc = openCopy('cal', 'cli_a', MEMBER_A)
    const ranges = await create(doc, admin, { kind: 'event.create', event: buildCalendarEvent() })
    const update = rawChange(doc, (raw) => {
      raw.getMap('events').delete(eventId)
    })

    const result = await checkDocumentChange({
      principal: admin,
      update,
      lookupOrigins: indexOf(ranges),
      lookupExisting: noExisting,
    })

    expect(result).toEqual({ ok: false, reason: 'delete_not_allowed' })
  })

  it('refuses an origin that has no index range', async () => {
    const doc = openCopy('cal', 'cli_a', MEMBER_A)
    await create(doc, admin, { kind: 'event.create', event: buildCalendarEvent() })

    const result = await checkDocumentChange({
      principal: admin,
      update: doc.applyLocalChange({ kind: 'event.edit', eventId, fields: { title: 'x' } }),
      lookupOrigins: indexOf([]),
      lookupExisting: noExisting,
    })

    expect(result).toEqual({ ok: false, reason: 'unknown_origin' })
  })
})
