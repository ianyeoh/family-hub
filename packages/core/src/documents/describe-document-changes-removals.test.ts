import * as Y from 'yjs'
import { describe, expect, it } from 'vitest'
import { buildCalendarEvent } from '../testing/build-calendar-event'
import { openCopy } from '../testing/document-copies'
import { describeDocumentChanges } from './describe-document-changes'

const event = buildCalendarEvent({ title: 'Swimming', location: 'Pool' })

function shared(): { author: ReturnType<typeof openCopy>; before: ReturnType<typeof openCopy> } {
  const author = openCopy('cal', 'cli_a')
  const created = author.applyLocalChange({ kind: 'event.create', event })
  const before = openCopy('cal', 'cli_b')
  before.applyRemoteUpdate(created)
  return { author, before }
}

function removalUpdate(state: Uint8Array, field: string): Uint8Array {
  const doc = new Y.Doc()
  Y.applyUpdate(doc, state)
  let captured = new Uint8Array()
  doc.on('update', (update: Uint8Array) => {
    captured = Uint8Array.from(update)
  })
  doc.getMap<Y.Map<unknown>>('events').get(event.id)?.delete(field)
  return captured
}

describe('F78 describeDocumentChanges removals', () => {
  it('reports a deleted event as a deleted change from false to true', () => {
    const { author, before } = shared()
    const update = author.applyLocalChange({ kind: 'event.delete', eventId: event.id })

    expect(describeDocumentChanges({ before, update })).toEqual([
      { entityId: event.id, field: 'deleted', oldValue: false, newValue: true },
    ])
  })

  it('reports a field removed from an event with its old value', () => {
    const { before } = shared()
    const update = removalUpdate(before.encodeState(), 'location')

    expect(describeDocumentChanges({ before, update })).toEqual([
      { entityId: event.id, field: 'location', oldValue: 'Pool', newValue: '' },
    ])
  })
})
