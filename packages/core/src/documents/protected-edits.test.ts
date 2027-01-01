import { describe, expect, it } from 'vitest'
import { AppError } from '../errors/app-error'
import { buildCalendarEvent } from '../testing/build-calendar-event'
import { buildListItem } from '../testing/build-list-item'
import { LIST_DOC_ID, MEMBER_B, openCopy } from '../testing/document-copies'
import type { DocumentChange } from './document-change'
import type { SharedDocument } from './shared-document'

const eventId = buildCalendarEvent().id
const itemId = buildListItem().id

function forged(kind: 'event' | 'item', fields: Record<string, unknown>): DocumentChange {
  const loose = Object.assign({}, fields)
  return kind === 'event'
    ? { kind: 'event.edit', eventId, fields: loose }
    : { kind: 'item.edit', itemId, fields: loose }
}

function openWithItem(): SharedDocument {
  const doc = openCopy(LIST_DOC_ID, 'cli_a')
  doc.applyLocalChange({ kind: 'item.create', item: buildListItem() })
  return doc
}

function openWithEvent(): SharedDocument {
  const doc = openCopy('cal', 'cli_a')
  doc.applyLocalChange({ kind: 'event.create', event: buildCalendarEvent() })
  return doc
}

const PROTECTED: [string, unknown][] = [
  ['createdBy', MEMBER_B],
  ['createdAt', '2030-01-01T00:00:00.000Z'],
  ['deleted', true],
  ['deletedAt', '2030-01-01T00:00:00.000Z'],
]

describe('protected fields on edit', () => {
  it.each(PROTECTED)('rejects an item edit that sets %s', (key, value) => {
    const doc = openWithItem()

    expect(() => doc.applyLocalChange(forged('item', { [key]: value }))).toThrow(AppError)
    expect(doc.readListItems()[0]).toMatchObject({
      createdBy: buildListItem().createdBy,
      deleted: false,
    })
  })

  it.each(PROTECTED)('rejects an event edit that sets %s', (key, value) => {
    const doc = openWithEvent()

    expect(() => doc.applyLocalChange(forged('event', { [key]: value }))).toThrow(AppError)
    expect(doc.readCalendarEvents()[0]?.deleted).toBe(false)
  })

  it('reports the offending field', () => {
    const doc = openWithItem()

    try {
      doc.applyLocalChange(forged('item', { deleted: true }))
      expect.unreachable()
    } catch (error) {
      expect(error).toMatchObject({
        code: 'VALIDATION_FAILED',
        details: [{ path: 'fields.deleted' }],
      })
    }
  })

  it('still accepts an ordinary edit', () => {
    const doc = openWithItem()

    doc.applyLocalChange(forged('item', { title: 'Eggs' }))

    expect(doc.readListItems()[0]?.title).toBe('Eggs')
  })
})
