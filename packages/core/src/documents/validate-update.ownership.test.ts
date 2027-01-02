import * as Y from 'yjs'
import { describe, expect, it } from 'vitest'
import { adult, child } from '../testing/check-fixtures'
import { MEMBER_A, MEMBER_B } from '../testing/document-copies'
import { OTHER_ID, check, editOwnTitle, twoEvents } from './hostile-update-fixtures'
import type { OriginRange } from './check-document-change'
import type { SharedDocument } from './shared-document'
import { rawChange } from '../testing/raw-document-edit'

describe('F6 validate update: owner of the named origin', () => {
  function withTitleOwner(ranges: OriginRange[], owner: OriginRange['owner']): OriginRange[] {
    return ranges.map((range) =>
      range.eventId === OTHER_ID && range.fields.includes('title') ? { ...range, owner } : range,
    )
  }

  it('refuses an edit whose named origin range belongs to another member', async () => {
    const { doc, ranges } = await twoEvents()

    const result = await check(child, editOwnTitle(doc), withTitleOwner(ranges, MEMBER_A))

    expect(result).toEqual({ ok: false, reason: 'not_permitted' })
  })

  it('accepts an edit whose named origin range belongs to the editor', async () => {
    const { doc, ranges } = await twoEvents()
    const mixed = ranges.map((range) =>
      range.eventId === OTHER_ID ? { ...range, owner: MEMBER_A } : range,
    )

    const result = await check(child, editOwnTitle(doc), withTitleOwner(mixed, MEMBER_B))

    expect(result.ok).toBe(true)
  })
})

describe('F6 validate update: re-assignment', () => {
  function reassign(doc: SharedDocument): Uint8Array {
    return rawChange(doc, (raw) => {
      raw.getMap<Y.Map<unknown>>('events').get(OTHER_ID)?.set('memberId', MEMBER_A)
    })
  }

  it('refuses a child changing memberId on an event it owns', async () => {
    const { doc, ranges } = await twoEvents()

    const result = await check(child, reassign(doc), ranges)

    expect(result).toEqual({ ok: false, reason: 'not_permitted' })
  })

  it('lets an adult re-assign an event and reports the new owner for the index', async () => {
    const { doc, ranges } = await twoEvents()

    const result = await check(adult, reassign(doc), ranges)

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.reassigned).toEqual([{ eventId: OTHER_ID, owner: MEMBER_A }])
    expect(result.newRanges.every((range) => range.owner === MEMBER_A)).toBe(true)
  })

  it('reports no re-assignment for an ordinary edit', async () => {
    const { doc, ranges } = await twoEvents()

    const result = await check(adult, editOwnTitle(doc), ranges)

    expect(result.ok && result.reassigned).toEqual([])
  })
})
