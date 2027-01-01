import { describe, expect, it } from 'vitest'
import { buildCalendarEvent } from '../testing/build-calendar-event'
import { buildListItem } from '../testing/build-list-item'
import { LIST_DOC_ID, openCopy } from '../testing/document-copies'
import { describeDocumentChanges } from './describe-document-changes'
import type { SharedDocument } from './shared-document'

const event = buildCalendarEvent({ title: 'Swimming' })

function calendarWithEvent(): { author: SharedDocument; before: SharedDocument } {
  const author = openCopy('cal', 'cli_a')
  const created = author.applyLocalChange({ kind: 'event.create', event })
  const before = openCopy('cal', 'cli_b')
  before.applyRemoteUpdate(created)
  return { author, before }
}

describe('F78 describeDocumentChanges', () => {
  it('reports the old and new title when a title changes', () => {
    const { author, before } = calendarWithEvent()
    const update = author.applyLocalChange({
      kind: 'event.edit',
      eventId: event.id,
      fields: { title: 'Dentist' },
    })

    expect(describeDocumentChanges({ before, update })).toEqual([
      { entityId: event.id, field: 'title', oldValue: 'Swimming', newValue: 'Dentist' },
    ])
  })

  it('reports one change per changed field', () => {
    const { author, before } = calendarWithEvent()
    const update = author.applyLocalChange({
      kind: 'event.edit',
      eventId: event.id,
      fields: { title: 'Dentist', location: 'Clinic' },
    })

    const changes = describeDocumentChanges({ before, update })

    expect(changes.map((change) => change.field)).toEqual(['location', 'title'])
    expect(changes.map((change) => change.newValue)).toEqual(['Clinic', 'Dentist'])
  })

  it('reports nothing for an update already applied', () => {
    const { author, before } = calendarWithEvent()
    const update = author.applyLocalChange({
      kind: 'event.edit',
      eventId: event.id,
      fields: { title: 'Dentist' },
    })
    before.applyRemoteUpdate(update)

    expect(describeDocumentChanges({ before, update })).toEqual([])
  })

  it('cuts a value to 200 characters', () => {
    const { author, before } = calendarWithEvent()
    const update = author.applyLocalChange({
      kind: 'event.edit',
      eventId: event.id,
      fields: { notes: 'n'.repeat(500) },
    })

    expect(describeDocumentChanges({ before, update })).toEqual([
      { entityId: event.id, field: 'notes', oldValue: '', newValue: 'n'.repeat(200) },
    ])
  })

  it('leaves the document it was given unchanged', () => {
    const { author, before } = calendarWithEvent()
    const update = author.applyLocalChange({
      kind: 'event.edit',
      eventId: event.id,
      fields: { title: 'Dentist' },
    })

    describeDocumentChanges({ before, update })

    expect(before.readCalendarEvents().map((stored) => stored.title)).toEqual(['Swimming'])
  })

  it('reports a null old value for every field of a created event', () => {
    const author = openCopy('cal', 'cli_a')
    const update = author.applyLocalChange({ kind: 'event.create', event })

    const changes = describeDocumentChanges({ before: openCopy('cal', 'cli_b'), update })

    expect(changes.find((change) => change.field === 'title')).toEqual({
      entityId: event.id,
      field: 'title',
      oldValue: null,
      newValue: 'Swimming',
    })
    expect(changes.every((change) => change.oldValue === null)).toBe(true)
  })

  it('reports a list item completion with boolean values', () => {
    const item = buildListItem()
    const author = openCopy(LIST_DOC_ID, 'cli_a')
    const created = author.applyLocalChange({ kind: 'item.create', item })
    const before = openCopy(LIST_DOC_ID, 'cli_b')
    before.applyRemoteUpdate(created)
    const update = author.applyLocalChange({
      kind: 'item.edit',
      itemId: item.id,
      fields: { done: true },
    })

    expect(describeDocumentChanges({ before, update })).toEqual([
      { entityId: item.id, field: 'done', oldValue: false, newValue: true },
    ])
  })

  it('does not report who or when an entry was last changed', () => {
    const { author, before } = calendarWithEvent()
    const update = author.applyLocalChange({
      kind: 'event.edit',
      eventId: event.id,
      fields: { title: 'Dentist' },
    })

    const fields = describeDocumentChanges({ before, update }).map((change) => change.field)

    expect(fields).not.toContain('lastChangedAt')
    expect(fields).not.toContain('lastChangedBy')
  })
})
