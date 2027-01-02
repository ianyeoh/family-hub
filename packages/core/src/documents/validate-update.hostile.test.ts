import * as Y from 'yjs'
import { describe, expect, it } from 'vitest'
import { child, eventId } from '../testing/check-fixtures'
import { forgeUpdate } from './forge-update'
import {
  OTHER_ID,
  acceptedTitleEdit,
  check,
  editOwnTitle,
  entityId,
  fieldId,
  mergedTitle,
  setTitle,
  titleId,
  twoEvents,
} from './hostile-update-fixtures'
import { eventEntry, rawChange } from '../testing/raw-document-edit'

describe('F6 validate update: hostile shapes', () => {
  it('accepts an honest edit of an own event', async () => {
    const { doc, ranges } = await twoEvents()

    const result = await check(child, editOwnTitle(doc), ranges)

    expect(result.ok).toBe(true)
  })

  it('refuses a rightOrigin that points at another member’s event', async () => {
    const { doc, ranges } = await twoEvents()
    const foreign = titleId(ranges, eventId)
    const update = forgeUpdate(editOwnTitle(doc), (item) => {
      item.rightOrigin = Y.createID(foreign.client, foreign.clock)
    })

    const result = await check(child, update, ranges)

    expect(result).toEqual({ ok: false, reason: 'not_permitted' })
  })

  it('accepts a rightOrigin that names an older value of the same field of an own event', async () => {
    const { doc, ranges } = await twoEvents()
    const older = titleId(ranges, OTHER_ID)
    const { first, accepted } = await acceptedTitleEdit(doc, ranges)
    const second = rawChange(doc, (raw) => {
      Y.applyUpdate(raw, first)
      raw.getMap<Y.Map<unknown>>('events').get(OTHER_ID)?.set('title', 'two')
    })
    const update = forgeUpdate(second, (item) => {
      item.rightOrigin = Y.createID(older.client, older.clock)
    })

    const result = await check(child, update, [...ranges, ...accepted])

    expect(result.ok).toBe(true)
  })

  it('refuses a rightOrigin that names another field of the same event', async () => {
    const { doc, ranges } = await twoEvents()
    const sibling = fieldId(ranges, OTHER_ID, 'memberId')
    const update = forgeUpdate(editOwnTitle(doc), (item) => {
      item.rightOrigin = Y.createID(sibling.client, sibling.clock)
    })

    const result = await check(child, update, ranges)

    expect(result).toEqual({ ok: false, reason: 'invalid_document' })
  })

  it('refuses a rightOrigin that is not in the index', async () => {
    const { doc, ranges } = await twoEvents()
    const update = forgeUpdate(editOwnTitle(doc), (item) => {
      item.rightOrigin = Y.createID(987654, 3)
    })

    const result = await check(child, update, ranges)

    expect(result).toEqual({ ok: false, reason: 'unknown_origin' })
  })

  it('refuses a parent that names another member’s event', async () => {
    const { doc, ranges } = await twoEvents()
    const foreign = entityId(ranges, eventId)
    const own = rawChange(doc, (raw) => {
      raw.getMap<Y.Map<unknown>>('events').get(OTHER_ID)?.set('extra', 'x')
    })
    const update = forgeUpdate(own, (item) => {
      item.parent = Y.createID(foreign.client, foreign.clock)
    })

    const honest = await check(child, own, ranges)
    const result = await check(child, update, ranges)

    expect(honest.ok).toBe(true)
    expect(result).toEqual({ ok: false, reason: 'not_permitted' })
  })

  it('refuses a new key written into another member’s event', async () => {
    const { doc, ranges } = await twoEvents()
    const update = rawChange(doc, (raw) => {
      eventEntry(raw).set('extra', 'x')
    })

    const result = await check(child, update, ranges)

    expect(result).toEqual({ ok: false, reason: 'not_permitted' })
  })
})

describe('F6 validate update: concurrent edits', () => {
  it('accepts two edits of one field made from the same origin', async () => {
    const { doc, ranges } = await twoEvents()
    const first = setTitle(doc, 'one')
    const second = setTitle(doc, 'two')

    const a = await check(child, first, ranges)
    const b = await check(child, second, ranges)

    expect(a.ok && b.ok).toBe(true)
    if (!a.ok || !b.ok) return
    const kept = [...ranges, ...a.newRanges, ...b.newRanges]
    const third = await check(child, setTitle(doc, 'three', [first, second]), kept)
    expect(['one', 'two']).toContain(mergedTitle(doc, [first, second]))
    expect(third.ok).toBe(true)
    expect(kept.filter((range) => range.fields.includes('title')).length).toBeGreaterThanOrEqual(3)
  })
})
