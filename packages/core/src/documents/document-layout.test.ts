import * as Y from 'yjs'
import { describe, expect, it } from 'vitest'
import { buildCalendarEvent } from '../testing/build-calendar-event'
import { buildListItem } from '../testing/build-list-item'
import { LIST_DOC_ID, MEMBER_A, openCopy } from '../testing/document-copies'

function raw(state: Uint8Array): Y.Doc {
  const doc = new Y.Doc()
  Y.applyUpdate(doc, state)
  return doc
}

describe('calendar document layout', () => {
  it('holds meta, events and one map per event with child maps', () => {
    const doc = openCopy('cal', 'cli_a', MEMBER_A)
    doc.applyLocalChange({ kind: 'event.create', event: buildCalendarEvent() })

    const root = raw(doc.encodeState())
    const event = root.getMap<Y.Map<unknown>>('events').get(buildCalendarEvent().id)

    expect(root.getMap('meta').get('schemaVersion')).toBe(1)
    expect([...root.share.keys()].sort()).toEqual(['events', 'meta'])
    expect(event?.get('title')).toBe('Swimming')
    expect(event?.get('rrule')).toBe('')
    expect(event?.get('exdates')).toBeInstanceOf(Y.Map)
    expect(event?.get('overrides')).toBeInstanceOf(Y.Map)
    expect(event?.get('reminders')).toBeInstanceOf(Y.Map)
  })

  it('writes one field per edit', () => {
    const doc = openCopy('cal', 'cli_a', MEMBER_A)
    doc.applyLocalChange({ kind: 'event.create', event: buildCalendarEvent() })

    const update = doc.applyLocalChange({
      kind: 'event.edit',
      eventId: buildCalendarEvent().id,
      fields: { title: 'Gym' },
    })

    const mirror = raw(doc.encodeState())
    const decoded = Y.decodeUpdate(update)
    expect(decoded.structs.length).toBe(3)
    expect(mirror.getMap<Y.Map<unknown>>('events').size).toBe(1)
  })

  it('never removes the key of a deleted event', () => {
    const doc = openCopy('cal', 'cli_a', MEMBER_A)
    doc.applyLocalChange({ kind: 'event.create', event: buildCalendarEvent() })

    doc.applyLocalChange({ kind: 'event.delete', eventId: buildCalendarEvent().id })

    const events = raw(doc.encodeState()).getMap<Y.Map<unknown>>('events')
    expect(events.get(buildCalendarEvent().id)?.get('deleted')).toBe(true)
  })
})

describe('list document layout', () => {
  it('holds meta and items', () => {
    const doc = openCopy(LIST_DOC_ID, 'cli_a', MEMBER_A)
    doc.applyLocalChange({ kind: 'item.create', item: buildListItem() })

    const root = raw(doc.encodeState())
    const item = root.getMap<Y.Map<unknown>>('items').get(buildListItem().id)

    expect(root.getMap('meta').get('schemaVersion')).toBe(1)
    expect([...root.share.keys()].sort()).toEqual(['items', 'meta'])
    expect(item?.get('order')).toBe('a0')
  })
})
