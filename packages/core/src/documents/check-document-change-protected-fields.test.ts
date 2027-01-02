import * as Y from 'yjs'
import { describe, expect, it } from 'vitest'
import { buildCalendarEvent } from '../testing/build-calendar-event'
import { buildListItem } from '../testing/build-list-item'
import { admin, create, eventId, indexOf, itemId, noExisting } from '../testing/check-fixtures'
import { LIST_DOC_ID, MEMBER_A, MEMBER_B, openCopy } from '../testing/document-copies'
import { checkDocumentChange } from './check-document-change'
import { rawChange } from '../testing/raw-document-edit'

const PROTECTED: [string, string][] = [
  ['id', 'other'],
  ['createdBy', MEMBER_B],
  ['createdAt', '2030-01-01T00:00:00.000Z'],
]

function entryOf(raw: Y.Doc, root: string, id: string): Y.Map<unknown> {
  const entry = raw.getMap<Y.Map<unknown>>(root).get(id)
  if (!entry) throw new Error('missing entry')
  return entry
}

describe('checkDocumentChange protected fields', () => {
  it.each(PROTECTED)('refuses a first write to %s of an event', async (key, value) => {
    const doc = openCopy('cal', 'cli_a', MEMBER_A)
    const ranges = await create(doc, admin, { kind: 'event.create', event: buildCalendarEvent() })
    const update = rawChange(doc, (raw) => {
      entryOf(raw, 'events', eventId).set(key, value)
    })

    const result = await checkDocumentChange({
      principal: admin,
      update,
      lookupOrigins: indexOf(ranges),
      lookupExisting: noExisting,
    })

    expect(result).toEqual({ ok: false, reason: 'protected_field' })
  })

  it.each(PROTECTED)('refuses a first write to %s of a list item', async (key, value) => {
    const doc = openCopy(LIST_DOC_ID, 'cli_a', MEMBER_A)
    const ranges = await create(doc, admin, { kind: 'item.create', item: buildListItem() })
    const update = rawChange(doc, (raw) => {
      entryOf(raw, 'items', itemId).set(key, value)
    })

    const result = await checkDocumentChange({
      principal: admin,
      update,
      lookupOrigins: indexOf(ranges),
      lookupExisting: noExisting,
    })

    expect(result).toEqual({ ok: false, reason: 'protected_field' })
  })
})
