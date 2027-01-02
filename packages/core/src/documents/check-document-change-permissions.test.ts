import { describe, expect, it } from 'vitest'
import { buildCalendarEvent } from '../testing/build-calendar-event'
import { buildListItem } from '../testing/build-list-item'
import {
  admin,
  check,
  create,
  device,
  deviceWithoutList,
  eventId,
  itemId,
  nobody,
  principal,
} from '../testing/check-fixtures'
import { LIST_DOC_ID, MEMBER_A, MEMBER_B, deliver, openCopy } from '../testing/document-copies'
import type { OriginRange } from './check-document-change'
import type { SharedDocument } from './shared-document'

describe('checkDocumentChange permissions', () => {
  function copyOf(doc: SharedDocument): SharedDocument {
    const copy = openCopy(doc.docId, 'cli_copy', MEMBER_A)
    deliver(copy, [doc.encodeState()])
    return copy
  }

  async function everyChange(): Promise<{ updates: Uint8Array[]; ranges: OriginRange[] }> {
    const calendar = openCopy('cal', 'cli_a', MEMBER_A)
    const list = openCopy(LIST_DOC_ID, 'cli_a', MEMBER_A)
    const ranges = [
      ...(await create(calendar, admin, { kind: 'event.create', event: buildCalendarEvent() })),
      ...(await create(list, admin, { kind: 'item.create', item: buildListItem() })),
    ]
    const newEvent = { kind: 'event.create', event: buildCalendarEvent() } as const
    const newItem = { kind: 'item.create', item: buildListItem() } as const
    const updates = [
      openCopy('cal', 'cli_x', MEMBER_A).applyLocalChange(newEvent),
      copyOf(calendar).applyLocalChange({ kind: 'event.edit', eventId, fields: { title: 'x' } }),
      copyOf(calendar).applyLocalChange({ kind: 'event.delete', eventId }),
      openCopy(LIST_DOC_ID, 'cli_x', MEMBER_A).applyLocalChange(newItem),
      list.applyLocalChange({ kind: 'item.edit', itemId, fields: { done: true } }),
    ]
    return { updates, ranges }
  }

  it('refuses a principal with no list or event permission on every change', async () => {
    const { updates, ranges } = await everyChange()

    const results = await Promise.all(updates.map((update) => check(nobody, update, ranges)))

    expect(results).toEqual(updates.map(() => ({ ok: false, reason: 'not_permitted' })))
  })

  it('refuses a device principal without event permissions editing the calendar', async () => {
    const doc = openCopy('cal', 'cli_a', MEMBER_A)
    const ranges = await create(doc, admin, { kind: 'event.create', event: buildCalendarEvent() })

    const result = await check(
      device,
      doc.applyLocalChange({ kind: 'event.edit', eventId, fields: { title: 'x' } }),
      ranges,
    )

    expect(result).toEqual({ ok: false, reason: 'not_permitted' })
  })

  it('lets a device principal with list:edit tick a list item', async () => {
    const doc = openCopy(LIST_DOC_ID, 'cli_a', MEMBER_A)
    const ranges = await create(doc, admin, { kind: 'item.create', item: buildListItem() })

    const result = await check(
      device,
      doc.applyLocalChange({ kind: 'item.edit', itemId, fields: { done: true } }),
      ranges,
    )

    expect(result.ok).toBe(true)
  })

  it('refuses a device principal without list:edit ticking a list item', async () => {
    const doc = openCopy(LIST_DOC_ID, 'cli_a', MEMBER_A)
    const ranges = await create(doc, admin, { kind: 'item.create', item: buildListItem() })

    const result = await check(
      deviceWithoutList,
      doc.applyLocalChange({ kind: 'item.edit', itemId, fields: { done: true } }),
      ranges,
    )

    expect(result).toEqual({ ok: false, reason: 'not_permitted' })
  })

  it.each([
    ['a title edit', { title: 'x' }],
    ['a re-assignment', { memberId: MEMBER_B }],
  ])(
    'refuses %s from a principal that holds every event permission but edit',
    async (_, fields) => {
      const doc = openCopy('cal', 'cli_a', MEMBER_A)
      const ranges = await create(doc, admin, { kind: 'event.create', event: buildCalendarEvent() })
      const noEdit = principal(
        admin.permissions.filter((permission) => permission !== 'event:edit'),
        MEMBER_A,
      )

      const result = await check(
        noEdit,
        doc.applyLocalChange({ kind: 'event.edit', eventId, fields }),
        ranges,
      )

      expect(result).toEqual({ ok: false, reason: 'not_permitted' })
    },
  )
})
