import * as Y from 'yjs'
import { describe, expect, it } from 'vitest'
import { buildCalendarEvent } from '../testing/build-calendar-event'
import { buildListItem } from '../testing/build-list-item'
import { admin, create, eventId, indexOf, itemId, noExisting } from '../testing/check-fixtures'
import { LIST_DOC_ID, MEMBER_A, openCopy } from '../testing/document-copies'
import { rawChange } from '../testing/raw-document-edit'
import { checkDocumentChange } from './check-document-change'

const SECOND_ID = 'evt_01HZX3K9M2Q7R8S5T6V0W1XY2B'

function check(update: Uint8Array): ReturnType<typeof checkDocumentChange> {
  return checkDocumentChange({
    principal: admin,
    update,
    lookupOrigins: indexOf([]),
    lookupExisting: noExisting,
  })
}

describe('F6 document change check: created ids result', () => {
  it('returns the id of an event the update creates', async () => {
    const update = openCopy('cal', 'cli_a', MEMBER_A).applyLocalChange({
      kind: 'event.create',
      event: buildCalendarEvent(),
    })

    const result = await check(update)

    expect(result).toMatchObject({ ok: true, createdIds: [eventId] })
  })

  it('returns the id of a list item the update creates', async () => {
    const update = openCopy(LIST_DOC_ID, 'cli_a', MEMBER_A).applyLocalChange({
      kind: 'item.create',
      item: buildListItem(),
    })

    const result = await check(update)

    expect(result).toMatchObject({ ok: true, createdIds: [itemId] })
  })

  it('returns every created id in creation order', async () => {
    const update = rawChange(openCopy('cal', 'cli_a', MEMBER_A), (raw) => {
      raw.transact(() => {
        for (const id of [eventId, SECOND_ID]) {
          const entry = new Y.Map<unknown>()
          raw.getMap('events').set(id, entry)
          entry.set('title', id)
        }
      })
    })

    const result = await check(update)

    expect(result).toMatchObject({ ok: true, createdIds: [eventId, SECOND_ID] })
  })

  it('returns no created id for an edit of an existing event', async () => {
    const doc = openCopy('cal', 'cli_a', MEMBER_A)
    const ranges = await create(doc, admin, { kind: 'event.create', event: buildCalendarEvent() })

    const result = await checkDocumentChange({
      principal: admin,
      update: doc.applyLocalChange({ kind: 'event.edit', eventId, fields: { title: 'x' } }),
      lookupOrigins: indexOf(ranges),
      lookupExisting: noExisting,
    })

    expect(result).toMatchObject({ ok: true, createdIds: [] })
  })
})
