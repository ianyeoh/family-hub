import * as Y from 'yjs'
import { describe, expect, it } from 'vitest'
import { buildCalendarEvent } from '../testing/build-calendar-event'
import { adult, child, create, eventId, indexOf, noExisting } from '../testing/check-fixtures'
import { MEMBER_A, MEMBER_B, openCopy } from '../testing/document-copies'
import {
  checkDocumentChange,
  type CheckDocumentChangeInput,
  type CheckDocumentChangeResult,
  type DocumentPrincipal,
  type ExistingEntity,
} from './check-document-change'
import { rawChange } from './raw-document-edit'

const REFUSED_NOT_PERMITTED = { ok: false, reason: 'not_permitted' }
const SECOND_ID = 'evt_01HZX3K9M2Q7R8S5T6V0W1XY2B'

function existingOwnedBy(
  owner: ExistingEntity['owner'],
): CheckDocumentChangeInput['lookupExisting'] {
  return (ids) => Promise.resolve(ids.map(() => ({ owner })))
}

function checkWith(
  who: DocumentPrincipal,
  update: Uint8Array,
  lookupExisting: CheckDocumentChangeInput['lookupExisting'],
): Promise<CheckDocumentChangeResult> {
  return checkDocumentChange({
    principal: who,
    update,
    lookupOrigins: indexOf([]),
    lookupExisting,
  })
}

function createUpdate(memberId: typeof MEMBER_A, overrides = {}): Uint8Array {
  return openCopy('cal', 'cli_x', memberId).applyLocalChange({
    kind: 'event.create',
    event: buildCalendarEvent(overrides),
  })
}

function twoEventsUpdate(): Uint8Array {
  return rawChange(openCopy('cal', 'cli_a', MEMBER_A), (raw) => {
    raw.transact(() => {
      for (const id of [eventId, SECOND_ID]) {
        const entry = new Y.Map<unknown>()
        raw.getMap('events').set(id, entry)
        entry.set('title', id)
      }
    })
  })
}

describe('F6 document change check: created ids', () => {
  it('accepts a create with a fresh id', async () => {
    const result = await checkWith(child, createUpdate(MEMBER_B), noExisting)

    expect(result.ok).toBe(true)
  })

  it('refuses a create over an existing id from a principal that may edit any event', async () => {
    const result = await checkWith(adult, createUpdate(MEMBER_A), existingOwnedBy(MEMBER_A))

    expect(result).toEqual(REFUSED_NOT_PERMITTED)
  })

  it('refuses a create over an existing id that the principal owns', async () => {
    const result = await checkWith(child, createUpdate(MEMBER_B), existingOwnedBy(MEMBER_B))

    expect(result).toEqual(REFUSED_NOT_PERMITTED)
  })

  it('refuses a create over an existing id that belongs to another member', async () => {
    const result = await checkWith(child, createUpdate(MEMBER_B), existingOwnedBy(MEMBER_A))

    expect(result).toEqual(REFUSED_NOT_PERMITTED)
  })

  it('refuses a create over an own event that rewrites createdBy', async () => {
    const update = createUpdate(MEMBER_B, { createdBy: MEMBER_A })

    const result = await checkWith(child, update, existingOwnedBy(MEMBER_B))

    expect(result).toEqual(REFUSED_NOT_PERMITTED)
  })

  it('refuses a create over a deleted event that writes deleted false', async () => {
    const update = createUpdate(MEMBER_B, { deleted: false })

    const result = await checkWith(child, update, existingOwnedBy(MEMBER_B))

    expect(result).toEqual(REFUSED_NOT_PERMITTED)
  })

  it('refuses a create over an existing id that has no owner', async () => {
    const deviceWriter: DocumentPrincipal = {
      permissions: ['event:create', 'event:edit:own'],
      memberId: null,
      kind: 'device',
    }

    const result = await checkWith(deviceWriter, createUpdate(MEMBER_A), existingOwnedBy(null))

    expect(result).toEqual(REFUSED_NOT_PERMITTED)
  })

  it('looks up only the ids the update creates', async () => {
    const asked: unknown[][] = []
    const doc = openCopy('cal', 'cli_a', MEMBER_A)
    const ranges = await create(doc, adult, { kind: 'event.create', event: buildCalendarEvent() })

    await checkDocumentChange({
      principal: adult,
      update: doc.applyLocalChange({ kind: 'event.edit', eventId, fields: { title: 'x' } }),
      lookupOrigins: indexOf(ranges),
      lookupExisting: (ids) => {
        asked.push(ids)
        return noExisting(ids)
      },
    })

    expect(asked).toEqual([])
  })
})

describe('F6 document change check: existing lookup alignment', () => {
  it('asks for every created id in creation order', async () => {
    const asked: unknown[][] = []

    await checkWith(adult, twoEventsUpdate(), (ids) => {
      asked.push(ids)
      return noExisting(ids)
    })

    expect(asked).toEqual([[eventId, SECOND_ID]])
  })

  it('refuses when only the second of two created ids exists', async () => {
    const result = await checkWith(adult, twoEventsUpdate(), () =>
      Promise.resolve([null, { owner: MEMBER_A }]),
    )

    expect(result).toEqual(REFUSED_NOT_PERMITTED)
  })

  it('refuses when only the first of two created ids exists', async () => {
    const result = await checkWith(adult, twoEventsUpdate(), () =>
      Promise.resolve([{ owner: MEMBER_A }, null]),
    )

    expect(result).toEqual(REFUSED_NOT_PERMITTED)
  })

  it('refuses when the lookup returns an empty array', async () => {
    const result = await checkWith(child, createUpdate(MEMBER_B), () => Promise.resolve([]))

    expect(result).toEqual({ ok: false, reason: 'invalid_document' })
  })

  it('refuses when the lookup returns fewer entries than ids', async () => {
    const result = await checkWith(adult, twoEventsUpdate(), () => Promise.resolve([null]))

    expect(result).toEqual({ ok: false, reason: 'invalid_document' })
  })

  it('refuses when the lookup returns more entries than ids', async () => {
    const result = await checkWith(adult, createUpdate(MEMBER_A), () =>
      Promise.resolve([null, null]),
    )

    expect(result).toEqual({ ok: false, reason: 'invalid_document' })
  })
})
