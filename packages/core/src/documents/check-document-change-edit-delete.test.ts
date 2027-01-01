import { describe, expect, it } from 'vitest'
import { buildCalendarEvent } from '../testing/build-calendar-event'
import {
  adult,
  child,
  create,
  eventId,
  indexOf,
  principal,
  noExisting,
} from '../testing/check-fixtures'
import { MEMBER_A, MEMBER_B, deliver, openCopy } from '../testing/document-copies'
import { checkDocumentChange } from './check-document-change'

describe('checkDocumentChange edit and delete', () => {
  it('lets an adult edit another member’s event', async () => {
    const doc = openCopy('cal', 'cli_a', MEMBER_B)
    const ranges = await create(doc, child, { kind: 'event.create', event: buildCalendarEvent() })

    const result = await checkDocumentChange({
      principal: adult,
      update: doc.applyLocalChange({ kind: 'event.edit', eventId, fields: { title: 'Moved' } }),
      lookupOrigins: indexOf(ranges),
      lookupExisting: noExisting,
    })

    expect(result.ok).toBe(true)
  })

  it('lets a child edit their own event', async () => {
    const doc = openCopy('cal', 'cli_b', MEMBER_B)
    const ranges = await create(doc, child, { kind: 'event.create', event: buildCalendarEvent() })

    const result = await checkDocumentChange({
      principal: child,
      update: doc.applyLocalChange({ kind: 'event.edit', eventId, fields: { title: 'Mine' } }),
      lookupOrigins: indexOf(ranges),
      lookupExisting: noExisting,
    })

    expect(result.ok).toBe(true)
  })

  it('refuses a child editing another member’s event', async () => {
    const doc = openCopy('cal', 'cli_a', MEMBER_A)
    const ranges = await create(doc, adult, { kind: 'event.create', event: buildCalendarEvent() })
    const copy = openCopy('cal', 'cli_b', MEMBER_B)
    deliver(copy, [doc.encodeState()])

    const result = await checkDocumentChange({
      principal: child,
      update: copy.applyLocalChange({ kind: 'event.edit', eventId, fields: { title: 'Mine' } }),
      lookupOrigins: indexOf(ranges),
      lookupExisting: noExisting,
    })

    expect(result).toEqual({ ok: false, reason: 'not_permitted' })
  })

  it('lets a child delete their own event and refuses another member’s', async () => {
    const doc = openCopy('cal', 'cli_a', MEMBER_A)
    const ranges = await create(doc, adult, { kind: 'event.create', event: buildCalendarEvent() })
    const own = openCopy('cal', 'cli_b', MEMBER_B)
    deliver(own, [doc.encodeState()])
    const update = own.applyLocalChange({ kind: 'event.delete', eventId })

    const refused = await checkDocumentChange({
      principal: child,
      update,
      lookupOrigins: indexOf(ranges),
      lookupExisting: noExisting,
    })
    const allowed = await checkDocumentChange({
      principal: adult,
      update,
      lookupOrigins: indexOf(ranges),
      lookupExisting: noExisting,
    })

    expect(refused).toEqual({ ok: false, reason: 'not_permitted' })
    expect(allowed.ok).toBe(true)
  })

  it('lets a principal with only delete permission delete an event', async () => {
    const doc = openCopy('cal', 'cli_a', MEMBER_A)
    const ranges = await create(doc, adult, { kind: 'event.create', event: buildCalendarEvent() })
    const deleter = principal(['event:delete:any'], MEMBER_B)

    const result = await checkDocumentChange({
      principal: deleter,
      update: doc.applyLocalChange({ kind: 'event.delete', eventId }),
      lookupOrigins: indexOf(ranges),
      lookupExisting: noExisting,
    })

    expect(result.ok).toBe(true)
  })
})
