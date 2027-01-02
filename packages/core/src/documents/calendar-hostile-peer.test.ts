import * as Y from 'yjs'
import { describe, expect, it } from 'vitest'
import { buildCalendarEvent } from '../testing/build-calendar-event'
import { deliver, openCopy } from '../testing/document-copies'

const eventId = buildCalendarEvent().id

function peerUpdate(edit: (events: Y.Map<unknown>) => void): Uint8Array {
  const raw = new Y.Doc()
  let captured: Uint8Array = new Uint8Array(0)
  raw.on('update', (update: Uint8Array) => {
    captured = update
  })
  raw.transact(() => {
    edit(raw.getMap('events'))
  })
  return captured
}

function goodEntry(): Y.Map<unknown> {
  const entry = new Y.Map<unknown>()
  entry.set('title', 'Dentist')
  entry.set('createdBy', buildCalendarEvent().createdBy)
  return entry
}

describe('readCalendarEvents with a hostile peer', () => {
  it('skips an entry that has no createdBy', () => {
    const doc = openCopy('cal', 'cli_a')
    const update = peerUpdate((events) => {
      const entry = goodEntry()
      entry.delete('createdBy')
      events.set(eventId, entry)
    })

    deliver(doc, [update])

    expect(doc.readCalendarEvents()).toEqual([])
  })

  it('skips an entry whose value is not an object', () => {
    const doc = openCopy('cal', 'cli_a')
    const update = peerUpdate((events) => {
      events.set(eventId, 'text')
    })

    deliver(doc, [update])

    expect(doc.readCalendarEvents()).toEqual([])
  })

  it('skips an entry whose key is not an event id', () => {
    const doc = openCopy('cal', 'cli_a')
    const update = peerUpdate((events) => {
      events.set('not-an-id', goodEntry())
    })

    deliver(doc, [update])

    expect(doc.readCalendarEvents()).toEqual([])
  })

  it('keeps the good entries next to a bad one', () => {
    const doc = openCopy('cal', 'cli_a')
    const update = peerUpdate((events) => {
      events.set(eventId, goodEntry())
      events.set('evt_01HZX3K9M2Q7R8S5T6V0W1XY2B', 7)
    })

    deliver(doc, [update])

    expect(doc.readCalendarEvents().map((event) => event.id)).toEqual([eventId])
  })
})
