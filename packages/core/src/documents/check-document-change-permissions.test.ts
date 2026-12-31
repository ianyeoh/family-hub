import { describe, expect, it } from 'vitest'
import { buildCalendarEvent } from '../testing/build-calendar-event'
import { buildListItem } from '../testing/build-list-item'
import {
  adult,
  create,
  device,
  deviceWithoutList,
  eventId,
  indexOf,
  itemId,
  nobody,
  noExisting,
} from '../testing/check-fixtures'
import { LIST_DOC_ID, MEMBER_A, deliver, openCopy } from '../testing/document-copies'
import { checkDocumentChange } from './check-document-change'
import type { SharedDocument } from './shared-document'

describe('checkDocumentChange permissions', () => {
  function copyOf(doc: SharedDocument): SharedDocument {
    const copy = openCopy(doc.docId, 'cli_copy', MEMBER_A)
    deliver(copy, [doc.encodeState()])
    return copy
  }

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
})
