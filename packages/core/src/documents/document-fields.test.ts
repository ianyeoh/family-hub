import { describe, expect, it } from 'vitest'
import { toConnectionId } from '../domain/connection-id'
import { toListItemId } from '../domain/event-id'
import { buildCalendarEvent } from '../testing/build-calendar-event'
import { buildListItem } from '../testing/build-list-item'
import {
  LIST_DOC_ID,
  MEMBER_A,
  MEMBER_B,
  buildAllDayEvent,
  deliver,
  openCopy,
} from '../testing/document-copies'
import { createSharedDocument } from './create-shared-document'

const eventId = buildCalendarEvent().id
const itemId = buildListItem().id

describe('calendar fields', () => {
  it('round-trips an all-day event from a provider with a recurrence', () => {
    const doc = openCopy('cal', 'cli_a')
    const event = buildAllDayEvent({
      memberId: MEMBER_B,
      recurrence: { rrule: 'FREQ=WEEKLY', exdates: [], overrides: {} },
      source: {
        kind: 'google',
        connectionId: toConnectionId('con_01HZX3K9M2Q7R8S5T6V0W1XY2A'),
        remoteCalendarId: 'primary',
      },
    })

    doc.applyLocalChange({ kind: 'event.create', event })

    expect(doc.readCalendarEvents()).toEqual([
      { ...event, lastChangedBy: MEMBER_A, lastChangedAt: '2026-02-01T00:00:01.000Z' },
    ])
  })

  it('writes only the fields given by an edit', () => {
    const doc = openCopy('cal', 'cli_a')
    doc.applyLocalChange({ kind: 'event.create', event: buildCalendarEvent() })

    doc.applyLocalChange({
      kind: 'event.edit',
      eventId,
      fields: {
        title: 'Gym',
        notes: undefined,
        recurrence: { rrule: 'FREQ=DAILY', exdates: [], overrides: {} },
      },
    })

    expect(doc.readCalendarEvents()[0]).toMatchObject({
      title: 'Gym',
      notes: '',
      recurrence: { rrule: 'FREQ=DAILY', exdates: [], overrides: {} },
    })
  })

  it('clears the recurrence with an empty rule', () => {
    const doc = openCopy('cal', 'cli_a')
    const recurrence = { rrule: 'FREQ=DAILY', exdates: [], overrides: {} }
    doc.applyLocalChange({ kind: 'event.create', event: buildCalendarEvent({ recurrence }) })

    doc.applyLocalChange({ kind: 'event.edit', eventId, fields: { recurrence: null } })

    expect(doc.readCalendarEvents()[0]?.recurrence).toBeNull()
  })

  it('edits the times and the person of an event', () => {
    const doc = openCopy('cal', 'cli_a')
    doc.applyLocalChange({ kind: 'event.create', event: buildCalendarEvent() })

    doc.applyLocalChange({
      kind: 'event.edit',
      eventId,
      fields: { startUtc: '2026-01-02T11:00:00.000Z', memberId: MEMBER_B, location: 'Pool' },
    })

    expect(doc.readCalendarEvents()[0]).toMatchObject({
      startUtc: '2026-01-02T11:00:00.000Z',
      memberId: MEMBER_B,
      location: 'Pool',
    })
  })

  it('keeps the first event when the same id is created twice', () => {
    const doc = openCopy('cal', 'cli_a')
    doc.applyLocalChange({ kind: 'event.create', event: buildCalendarEvent() })

    const update = doc.applyLocalChange({
      kind: 'event.create',
      event: buildCalendarEvent({ title: 'Other' }),
    })

    expect(update).toHaveLength(0)
    expect(doc.readCalendarEvents()).toHaveLength(1)
    expect(doc.readCalendarEvents()[0]?.title).toBe('Swimming')
  })

  it('stamps the delete time and keeps the event', () => {
    const doc = openCopy('cal', 'cli_a')
    doc.applyLocalChange({ kind: 'event.create', event: buildCalendarEvent() })

    doc.applyLocalChange({ kind: 'event.delete', eventId })

    expect(doc.readCalendarEvents()[0]).toMatchObject({
      deleted: true,
      deletedAt: '2026-02-01T00:00:02.000Z',
    })
  })
})

describe('list fields', () => {
  it('edits done, doneBy and doneAt', () => {
    const doc = openCopy(LIST_DOC_ID, 'cli_a')
    doc.applyLocalChange({ kind: 'item.create', item: buildListItem() })

    doc.applyLocalChange({
      kind: 'item.edit',
      itemId,
      fields: { done: true, doneBy: MEMBER_A, doneAt: '2026-02-02T00:00:00.000Z', notes: '2 L' },
    })

    expect(doc.readListItems()[0]).toMatchObject({
      done: true,
      doneBy: MEMBER_A,
      doneAt: '2026-02-02T00:00:00.000Z',
      notes: '2 L',
    })
  })

  it('sorts by order and then by id', () => {
    const doc = openCopy(LIST_DOC_ID, 'cli_a')
    const ids = ['C', 'B', 'A'].map((suffix) => toListItemId(`itm_01HZX3K9M2Q7R8S5T6V0W1XY2${suffix}`))
    const orders = ['a1', 'a0', 'a0']
    ids.forEach((id, index) => {
      doc.applyLocalChange({ kind: 'item.create', item: buildListItem({ id, order: orders[index] ?? '' }) })
    })

    expect(doc.readListItems().map((item) => item.id)).toEqual([ids[2], ids[1], ids[0]])
  })

  it('returns an empty update for an unknown item and keeps a duplicate create out', () => {
    const doc = openCopy(LIST_DOC_ID, 'cli_a')

    const unknown = doc.applyLocalChange({ kind: 'item.delete', itemId })
    doc.applyLocalChange({ kind: 'item.create', item: buildListItem() })
    const duplicate = doc.applyLocalChange({ kind: 'item.create', item: buildListItem() })

    expect([unknown.length, duplicate.length]).toEqual([0, 0])
    expect(doc.readListItems()).toHaveLength(1)
  })
})

describe('state and updates', () => {
  it('loads a copy from encodeState', () => {
    const doc = openCopy('cal', 'cli_a')
    doc.applyLocalChange({ kind: 'event.create', event: buildCalendarEvent() })

    const loaded = createSharedDocument({
      docId: 'cal',
      clock: { now: () => '2026-03-01T00:00:00.000Z' },
      actor: { memberId: MEMBER_B, clientId: 'cli_b' },
      state: doc.encodeState(),
    })

    expect(loaded.docId).toBe('cal')
    expect(loaded.readCalendarEvents()).toEqual(doc.readCalendarEvents())
  })

  it('ignores an empty update and an update applied twice', () => {
    const doc = openCopy('cal', 'cli_a')
    const other = openCopy('cal', 'cli_b')
    const update = doc.applyLocalChange({ kind: 'event.create', event: buildCalendarEvent() })

    deliver(other, [new Uint8Array(), update, update])

    expect(other.readCalendarEvents()).toEqual(doc.readCalendarEvents())
  })

  it('reads no events from a list and no items from a calendar', () => {
    expect(openCopy(LIST_DOC_ID, 'cli_a').readCalendarEvents()).toEqual([])
    expect(openCopy('cal', 'cli_a').readListItems()).toEqual([])
  })
})
