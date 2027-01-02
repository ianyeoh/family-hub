import { describe, expect, it } from 'vitest'
import { buildCalendarEvent } from '../testing/build-calendar-event'
import { buildListItem } from '../testing/build-list-item'
import { LIST_DOC_ID, openCopy } from '../testing/document-copies'
import { removeEntityUpdate, removeFieldUpdate } from './removal-update'
import { describeDocumentChanges } from './describe-document-changes'

const event = buildCalendarEvent({ title: 'Swimming', location: 'Pool' })
const item = buildListItem({ notes: 'Wholemeal', done: true })

function shared(): { author: ReturnType<typeof openCopy>; before: ReturnType<typeof openCopy> } {
  const author = openCopy('cal', 'cli_a')
  const created = author.applyLocalChange({ kind: 'event.create', event })
  const before = openCopy('cal', 'cli_b')
  before.applyRemoteUpdate(created)
  return { author, before }
}

function sharedList(): {
  author: ReturnType<typeof openCopy>
  before: ReturnType<typeof openCopy>
} {
  const author = openCopy(LIST_DOC_ID, 'cli_a')
  const before = openCopy(LIST_DOC_ID, 'cli_b')
  before.applyRemoteUpdate(author.applyLocalChange({ kind: 'item.create', item }))
  return { author, before }
}

describe('F78 describeDocumentChanges removals', () => {
  it('reports a deleted event as a deleted change from false to true', () => {
    const { author, before } = shared()
    const update = author.applyLocalChange({ kind: 'event.delete', eventId: event.id })

    expect(describeDocumentChanges({ before, update })).toEqual([
      { entityId: event.id, field: 'deleted', oldValue: false, newValue: true },
    ])
  })

  it('reports a deleted list item as a deleted change and not deletedAt', () => {
    const { author, before } = sharedList()
    const update = author.applyLocalChange({ kind: 'item.delete', itemId: item.id })

    expect(describeDocumentChanges({ before, update })).toEqual([
      { entityId: item.id, field: 'deleted', oldValue: false, newValue: true },
    ])
  })

  it('reports a field removed from an event with its old value', () => {
    const { before } = shared()
    const update = removeFieldUpdate(before, 'events', event.id, 'location')

    expect(describeDocumentChanges({ before, update })).toEqual([
      { entityId: event.id, field: 'location', oldValue: 'Pool', newValue: '' },
    ])
  })

  it('reports a field removed from a list item with its old value', () => {
    const { before } = sharedList()
    const update = removeFieldUpdate(before, 'items', item.id, 'notes')

    expect(describeDocumentChanges({ before, update })).toEqual([
      { entityId: item.id, field: 'notes', oldValue: 'Wholemeal', newValue: '' },
    ])
  })

  it('reports a removed boolean field as its default', () => {
    const { before } = sharedList()
    const update = removeFieldUpdate(before, 'items', item.id, 'done')

    expect(describeDocumentChanges({ before, update })).toEqual([
      { entityId: item.id, field: 'done', oldValue: true, newValue: false },
    ])
  })

  it('reports nothing for a removed field that already held its default', () => {
    const { before } = shared()
    const update = removeFieldUpdate(before, 'events', event.id, 'notes')

    expect(describeDocumentChanges({ before, update })).toEqual([])
  })

  it('reports nothing for a removed protected field', () => {
    const { before } = shared()
    const update = removeFieldUpdate(before, 'events', event.id, 'createdAt')

    expect(describeDocumentChanges({ before, update })).toEqual([])
  })

  it('reports an event removed from the document with its last values', () => {
    const { before } = shared()
    const update = removeEntityUpdate(before, 'events', event.id)

    const [change, ...rest] = describeDocumentChanges({ before, update })

    expect(rest).toEqual([])
    expect(change).toMatchObject({ entityId: event.id, field: 'removed', newValue: null })
    expect(change?.oldValue).toContain('Swimming')
    expect(change?.oldValue).toContain('Pool')
  })

  it('reports a list item removed from the document with its last values', () => {
    const { before } = sharedList()
    const update = removeEntityUpdate(before, 'items', item.id)

    const [change, ...rest] = describeDocumentChanges({ before, update })

    expect(rest).toEqual([])
    expect(change).toMatchObject({ entityId: item.id, field: 'removed', newValue: null })
    expect(change?.oldValue).toContain('Wholemeal')
  })
})
