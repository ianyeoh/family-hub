import * as Y from 'yjs'
import { describe, expect, it } from 'vitest'
import { admin, member, principal } from '../testing/check-fixtures'
import { MEMBER_A, MEMBER_B } from '../testing/document-copies'
import { OTHER_ID, check, editOwnTitle, twoEvents } from './hostile-update-fixtures'
import type { SharedDocument } from './shared-document'
import { rawChange } from '../testing/raw-document-edit'

describe('F6 validate update: owner of the named origin', () => {
  it('accepts an edit whose named origin range belongs to another member', async () => {
    const { doc, ranges } = await twoEvents()
    const foreign = ranges.map((range) =>
      range.eventId === OTHER_ID ? { ...range, owner: MEMBER_A } : range,
    )

    const result = await check(member, editOwnTitle(doc), foreign)

    expect(result.ok).toBe(true)
  })
})

describe('F6 validate update: re-assignment', () => {
  function reassign(doc: SharedDocument): Uint8Array {
    return rawChange(doc, (raw) => {
      raw.getMap<Y.Map<unknown>>('events').get(OTHER_ID)?.set('memberId', MEMBER_A)
    })
  }

  it('refuses a principal without edit permission changing memberId', async () => {
    const { doc, ranges } = await twoEvents()

    const result = await check(principal(['event:create'], MEMBER_B), reassign(doc), ranges)

    expect(result).toEqual({ ok: false, reason: 'not_permitted' })
  })

  it('lets a member re-assign an event and reports the new owner for the index', async () => {
    const { doc, ranges } = await twoEvents()

    const result = await check(member, reassign(doc), ranges)

    expect(result.ok && result.reassigned).toEqual([{ eventId: OTHER_ID, owner: MEMBER_A }])
  })

  it('lets an admin re-assign an event and reports the new owner for the index', async () => {
    const { doc, ranges } = await twoEvents()

    const result = await check(admin, reassign(doc), ranges)

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.reassigned).toEqual([{ eventId: OTHER_ID, owner: MEMBER_A }])
    expect(result.newRanges.every((range) => range.owner === MEMBER_A)).toBe(true)
  })

  it('reports no re-assignment for an ordinary edit', async () => {
    const { doc, ranges } = await twoEvents()

    const result = await check(admin, editOwnTitle(doc), ranges)

    expect(result.ok && result.reassigned).toEqual([])
  })
})
