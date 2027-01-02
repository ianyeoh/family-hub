import * as Y from 'yjs'
import { describe, expect, it } from 'vitest'
import { toEventId } from '../domain/event-id'
import { buildCalendarEvent } from '../testing/build-calendar-event'
import { adult, child, create, eventId, indexOf, noExisting } from '../testing/check-fixtures'
import { forgeUpdate } from './forge-update'
import { MEMBER_A, MEMBER_B, openCopy } from '../testing/document-copies'
import {
  checkDocumentChange,
  type CheckDocumentChangeResult,
  type DocumentPrincipal,
  type OriginRange,
} from './check-document-change'
import { eventEntry, rawChange } from '../testing/raw-document-edit'
import type { SharedDocument } from './shared-document'

const OTHER_ID = toEventId('evt_01HZX3K9M2Q7R8S5T6V0W1XY2B')

function check(
  who: DocumentPrincipal,
  update: Uint8Array,
  ranges: OriginRange[],
): Promise<CheckDocumentChangeResult> {
  return checkDocumentChange({
    principal: who,
    update,
    lookupOrigins: indexOf(ranges),
    lookupExisting: noExisting,
  })
}

async function twoEvents(): Promise<{ doc: SharedDocument; ranges: OriginRange[] }> {
  const doc = openCopy('cal', 'cli_a', MEMBER_A)
  const adults = await create(doc, adult, { kind: 'event.create', event: buildCalendarEvent() })
  const childs = await create(doc, child, {
    kind: 'event.create',
    event: buildCalendarEvent({ id: OTHER_ID }),
  })
  return { doc, ranges: [...adults, ...childs] }
}

function fieldId(
  ranges: OriginRange[],
  id: string,
  field: string,
): { client: number; clock: number } {
  for (const range of ranges) {
    const offset = range.fields.indexOf(field)
    if (range.eventId === id && offset >= 0) {
      return { client: range.client, clock: range.clock + offset }
    }
  }
  throw new Error(`no ${field} range`)
}

function titleId(ranges: OriginRange[], id: string): { client: number; clock: number } {
  return fieldId(ranges, id, 'title')
}

function entityId(ranges: OriginRange[], id: string): { client: number; clock: number } {
  for (const range of ranges) {
    const offset = range.fields.indexOf(null)
    if (range.eventId === id && offset >= 0) {
      return { client: range.client, clock: range.clock + offset }
    }
  }
  throw new Error('no entity range')
}

function editOwnTitle(doc: SharedDocument): Uint8Array {
  return rawChange(doc, (raw) => {
    raw.getMap<Y.Map<unknown>>('events').get(OTHER_ID)?.set('title', 'mine')
  })
}

function setTitle(doc: SharedDocument, title: string, seen: Uint8Array[] = []): Uint8Array {
  return rawChange(doc, (raw) => {
    for (const update of seen) Y.applyUpdate(raw, update)
    raw.getMap<Y.Map<unknown>>('events').get(OTHER_ID)?.set('title', title)
  })
}

function mergedTitle(doc: SharedDocument, updates: Uint8Array[]): unknown {
  const merged = new Y.Doc()
  Y.applyUpdate(merged, doc.encodeState())
  for (const update of updates) Y.applyUpdate(merged, update)
  return merged.getMap<Y.Map<unknown>>('events').get(OTHER_ID)?.get('title')
}

async function acceptedTitleEdit(
  doc: SharedDocument,
  ranges: OriginRange[],
): Promise<{ first: Uint8Array; accepted: OriginRange[] }> {
  const first = setTitle(doc, 'one')
  const result = await check(child, first, ranges)
  if (!result.ok) throw new Error('setup refused')
  return { first, accepted: result.newRanges }
}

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
