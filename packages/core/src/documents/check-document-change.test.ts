import * as Y from 'yjs'
import { describe, expect, it } from 'vitest'
import { buildCalendarEvent } from '../testing/build-calendar-event'
import { buildListItem } from '../testing/build-list-item'
import {
  adult,
  child,
  create,
  device,
  deviceWithoutList,
  eventId,
  indexOf,
  itemId,
  nobody,
  principal,
  noExisting,
} from '../testing/check-fixtures'
import { LIST_DOC_ID, MEMBER_A, MEMBER_B, deliver, openCopy } from '../testing/document-copies'
import { eventEntry, rawChange } from './raw-document-edit'
import { checkDocumentChange } from './check-document-change'
import { DOCUMENT_RULES } from './document-rules'
import type { SharedDocument } from './shared-document'

function copyOf(doc: SharedDocument): SharedDocument {
  const copy = openCopy(doc.docId, 'cli_copy', MEMBER_A)
  deliver(copy, [doc.encodeState()])
  return copy
}

describe('checkDocumentChange', () => {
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

  it('refuses a principal with no list or event permission on every change', async () => {
    const calendar = openCopy('cal', 'cli_a', MEMBER_A)
    const list = openCopy(LIST_DOC_ID, 'cli_a', MEMBER_A)
    const calendarRanges = await create(calendar, adult, {
      kind: 'event.create',
      event: buildCalendarEvent(),
    })
    const listRanges = await create(list, adult, { kind: 'item.create', item: buildListItem() })
    const updates = [
      openCopy('cal', 'cli_x', MEMBER_A).applyLocalChange({
        kind: 'event.create',
        event: buildCalendarEvent(),
      }),
      copyOf(calendar).applyLocalChange({
        kind: 'event.edit',
        eventId,
        fields: { title: 'x' },
      }),
      copyOf(calendar).applyLocalChange({ kind: 'event.delete', eventId }),
      openCopy(LIST_DOC_ID, 'cli_x', MEMBER_A).applyLocalChange({
        kind: 'item.create',
        item: buildListItem(),
      }),
      list.applyLocalChange({ kind: 'item.edit', itemId, fields: { done: true } }),
    ]

    const results = await Promise.all(
      updates.map((update) =>
        checkDocumentChange({
          principal: nobody,
          update,
          lookupOrigins: indexOf([...calendarRanges, ...listRanges]),
          lookupExisting: noExisting,
        }),
      ),
    )

    expect(results).toEqual(updates.map(() => ({ ok: false, reason: 'not_permitted' })))
  })

  it('refuses a device principal without event permissions editing the calendar', async () => {
    const doc = openCopy('cal', 'cli_a', MEMBER_A)
    const ranges = await create(doc, adult, { kind: 'event.create', event: buildCalendarEvent() })

    const result = await checkDocumentChange({
      principal: device,
      update: doc.applyLocalChange({ kind: 'event.edit', eventId, fields: { title: 'x' } }),
      lookupOrigins: indexOf(ranges),
      lookupExisting: noExisting,
    })

    expect(result).toEqual({ ok: false, reason: 'not_permitted' })
  })

  it('lets a device principal with list:edit tick a list item', async () => {
    const doc = openCopy(LIST_DOC_ID, 'cli_a', MEMBER_A)
    const ranges = await create(doc, adult, { kind: 'item.create', item: buildListItem() })

    const result = await checkDocumentChange({
      principal: device,
      update: doc.applyLocalChange({ kind: 'item.edit', itemId, fields: { done: true } }),
      lookupOrigins: indexOf(ranges),
      lookupExisting: noExisting,
    })

    expect(result.ok).toBe(true)
  })

  it('refuses a device principal without list:edit ticking a list item', async () => {
    const doc = openCopy(LIST_DOC_ID, 'cli_a', MEMBER_A)
    const ranges = await create(doc, adult, { kind: 'item.create', item: buildListItem() })

    const result = await checkDocumentChange({
      principal: deviceWithoutList,
      update: doc.applyLocalChange({ kind: 'item.edit', itemId, fields: { done: true } }),
      lookupOrigins: indexOf(ranges),
      lookupExisting: noExisting,
    })

    expect(result).toEqual({ ok: false, reason: 'not_permitted' })
  })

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

  it('refuses a write to the meta root', async () => {
    const doc = openCopy('cal', 'cli_a', MEMBER_A)
    const update = rawChange(doc, (raw) => {
      raw.getMap('meta').set('extra', 1)
    })

    const result = await checkDocumentChange({
      principal: adult,
      update,
      lookupOrigins: indexOf([]),
      lookupExisting: noExisting,
    })

    expect(result).toEqual({ ok: false, reason: 'invalid_document' })
  })

  it('refuses a write to an unknown root', async () => {
    const doc = openCopy('cal', 'cli_a', MEMBER_A)
    const update = rawChange(doc, (raw) => {
      raw.getMap('other').set('a', 1)
    })

    const result = await checkDocumentChange({
      principal: adult,
      update,
      lookupOrigins: indexOf([]),
      lookupExisting: noExisting,
    })

    expect(result).toEqual({ ok: false, reason: 'invalid_document' })
  })

  it('refuses an update that mixes events and list items', async () => {
    const doc = openCopy('cal', 'cli_a', MEMBER_A)
    const update = rawChange(doc, (raw) => {
      raw.transact(() => {
        raw.getMap('events').set(eventId, new Y.Map())
        raw.getMap('items').set(itemId, new Y.Map())
      })
    })

    const result = await checkDocumentChange({
      principal: adult,
      update,
      lookupOrigins: indexOf([]),
      lookupExisting: noExisting,
    })

    expect(result).toEqual({ ok: false, reason: 'invalid_document' })
  })

  it('refuses a root entry whose key is not an id', async () => {
    const doc = openCopy('cal', 'cli_a', MEMBER_A)
    const update = rawChange(doc, (raw) => {
      raw.getMap('events').set('not-an-id', new Y.Map())
    })

    const result = await checkDocumentChange({
      principal: adult,
      update,
      lookupOrigins: indexOf([]),
      lookupExisting: noExisting,
    })

    expect(result).toEqual({ ok: false, reason: 'invalid_document' })
  })

  it('refuses bytes that are not an update', async () => {
    const result = await checkDocumentChange({
      principal: adult,
      update: new Uint8Array([255, 255, 255, 255]),
      lookupOrigins: indexOf([]),
      lookupExisting: noExisting,
    })

    expect(result).toEqual({ ok: false, reason: 'invalid_document' })
  })

  it('accepts an empty update without ranges', async () => {
    const result = await checkDocumentChange({
      principal: nobody,
      update: new Uint8Array([0, 0]),
      lookupOrigins: indexOf([]),
      lookupExisting: noExisting,
    })

    expect(result).toEqual({ ok: true, newRanges: [] })
  })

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

describe('DOCUMENT_RULES', () => {
  it('is a list of rule functions', () => {
    expect(DOCUMENT_RULES.length).toBeGreaterThan(0)
    expect(DOCUMENT_RULES.every((rule) => typeof rule === 'function')).toBe(true)
  })
})
