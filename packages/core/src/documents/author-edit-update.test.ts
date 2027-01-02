import { describe, expect, it } from 'vitest'
import { toEventId, toListItemId } from '../domain/event-id'
import { buildCalendarEvent, buildListItem, openCopy } from '../testing'
import { LIST_DOC_ID, MEMBER_B, stepClock } from '../testing/document-copies'
import { authorEditUpdate, type DocumentState } from './author-edit-update'
import { CALENDAR_DOC_ID } from './document-kind'
import type { DocumentChange } from './document-change'

const ACTOR = { memberId: MEMBER_B, clientId: 'mcp-grant-1' }
const FIRST = toEventId('evt_01HZX3K9M2Q7R8S5T6V0W1XY2A')
const SECOND = toEventId('evt_01HZX3K9M2Q7R8S5T6V0W1XY2B')

function seededCalendar(): { state: DocumentState; tail: Uint8Array } {
  const source = openCopy(CALENDAR_DOC_ID, 'web-1')
  source.applyLocalChange({ kind: 'event.create', event: buildCalendarEvent({ id: FIRST }) })
  const snapshot = source.encodeState()
  const tail = source.applyLocalChange({
    kind: 'event.create',
    event: buildCalendarEvent({ id: SECOND, title: 'Piano' }),
  })
  return { state: { docId: CALENDAR_DOC_ID, snapshot, tail: [tail] }, tail }
}

function author(state: DocumentState, change: DocumentChange): Uint8Array {
  return authorEditUpdate(state, { change, actor: ACTOR, clock: stepClock() })
}

function replicaOf(state: DocumentState): ReturnType<typeof openCopy> {
  const replica = openCopy(state.docId, 'web-2')
  for (const update of [state.snapshot, ...state.tail]) {
    if (update) replica.applyRemoteUpdate(update)
  }
  return replica
}

describe('authorEditUpdate', () => {
  it('edits a field of an event that sits in the snapshot', () => {
    const { state } = seededCalendar()
    const update = author(state, {
      kind: 'event.edit',
      eventId: FIRST,
      fields: { title: 'Diving' },
    })
    const replica = replicaOf(state)
    replica.applyRemoteUpdate(update)
    const titles = replica.readCalendarEvents().map((event) => event.title)
    expect(titles).toEqual(['Diving', 'Piano'])
  })

  it('edits an event that only the tail holds', () => {
    const { state } = seededCalendar()
    const update = author(state, { kind: 'event.edit', eventId: SECOND, fields: { title: 'Harp' } })
    const replica = replicaOf(state)
    replica.applyRemoteUpdate(update)
    expect(replica.readCalendarEvents().map((event) => event.title)).toEqual(['Swimming', 'Harp'])
  })

  it('returns only the diff, smaller than the whole state', () => {
    const { state } = seededCalendar()
    const update = author(state, {
      kind: 'event.edit',
      eventId: FIRST,
      fields: { title: 'Diving' },
    })
    const whole = replicaOf(state).encodeState()
    expect(update.length).toBeGreaterThan(0)
    expect(update.length).toBeLessThan(whole.length)
  })

  it('moves an event', () => {
    const { state } = seededCalendar()
    const startUtc = '2026-01-03T09:00:00.000Z'
    const update = author(state, {
      kind: 'event.edit',
      eventId: FIRST,
      fields: { startUtc, endUtc: '2026-01-03T10:00:00.000Z' },
    })
    const replica = replicaOf(state)
    replica.applyRemoteUpdate(update)
    const moved = replica.readCalendarEvents().find((event) => event.id === FIRST)
    expect(moved).toMatchObject({ startUtc })
  })

  it('creates an event from an empty document', () => {
    const state: DocumentState = { docId: CALENDAR_DOC_ID, snapshot: null, tail: [] }
    const update = author(state, { kind: 'event.create', event: buildCalendarEvent({ id: FIRST }) })
    const replica = replicaOf(state)
    replica.applyRemoteUpdate(update)
    expect(replica.readCalendarEvents()).toHaveLength(1)
  })

  it('deletes an event', () => {
    const { state } = seededCalendar()
    const update = author(state, { kind: 'event.delete', eventId: FIRST })
    const replica = replicaOf(state)
    replica.applyRemoteUpdate(update)
    const live = replica.readCalendarEvents().filter((event) => !event.deleted)
    expect(live.map((event) => event.id)).toEqual([SECOND])
  })

  it('adds and checks a list item', () => {
    const item = buildListItem({ id: toListItemId('itm_01HZX3K9M2Q7R8S5T6V0W1XY2A') })
    const empty: DocumentState = { docId: LIST_DOC_ID, snapshot: null, tail: [] }
    const added = author(empty, { kind: 'item.create', item })
    const state: DocumentState = { docId: LIST_DOC_ID, snapshot: added, tail: [] }
    const checked = author(state, {
      kind: 'item.edit',
      itemId: item.id,
      fields: { done: true, doneBy: MEMBER_B, doneAt: '2026-02-01T00:00:00.000Z' },
    })
    const replica = replicaOf({ ...state, tail: [checked] })
    expect(replica.readListItems()).toMatchObject([{ id: item.id, done: true }])
  })

  it('returns an empty update when the event is not in the document', () => {
    const { state } = seededCalendar()
    const missing = toEventId('evt_01HZX3K9M2Q7R8S5T6V0W1XY2Z')
    const update = author(state, { kind: 'event.edit', eventId: missing, fields: { title: 'x' } })
    expect(update).toHaveLength(0)
  })

  it('returns an empty update when the event is already deleted', () => {
    const { state } = seededCalendar()
    const deleted = author(state, { kind: 'event.delete', eventId: FIRST })
    const after: DocumentState = { ...state, tail: [...state.tail, deleted] }
    const edit = author(after, { kind: 'event.edit', eventId: FIRST, fields: { title: 'x' } })
    const again = author(after, { kind: 'event.delete', eventId: FIRST })
    expect([edit.length, again.length]).toEqual([0, 0])
  })

  it('returns an empty update when a delete names a missing event', () => {
    const { state } = seededCalendar()
    const missing = toEventId('evt_01HZX3K9M2Q7R8S5T6V0W1XY2Z')
    expect(author(state, { kind: 'event.delete', eventId: missing })).toHaveLength(0)
  })

  it('stamps the acting member on the change', () => {
    const { state } = seededCalendar()
    const update = author(state, { kind: 'event.edit', eventId: FIRST, fields: { title: 'Dive' } })
    const replica = replicaOf(state)
    replica.applyRemoteUpdate(update)
    const edited = replica.readCalendarEvents().find((event) => event.id === FIRST)
    expect(edited?.lastChangedBy).toBe(MEMBER_B)
  })
})
