import { describe, expect, it } from 'vitest'
import { toEventId, toListItemId } from '../domain/event-id'
import { AppError } from '../errors/app-error'
import { buildCalendarEvent } from '../testing/build-calendar-event'
import { buildListItem } from '../testing/build-list-item'
import {
  LIST_DOC_ID,
  MEMBER_A,
  MEMBER_B,
  deliver,
  openCopy,
  stepClock,
} from '../testing/document-copies'
import { createSharedDocument } from './create-shared-document'
import type { SharedDocument } from './shared-document'

const eventId = buildCalendarEvent().id
const itemId = buildListItem().id

function calendarPair(): SharedDocument[] {
  const a = openCopy('cal', 'cli_a', MEMBER_A)
  const b = openCopy('cal', 'cli_b', MEMBER_B)
  deliver(b, [a.applyLocalChange({ kind: 'event.create', event: buildCalendarEvent() })])
  return [a, b]
}

function listPair(): SharedDocument[] {
  const a = openCopy(LIST_DOC_ID, 'cli_a', MEMBER_A)
  const b = openCopy(LIST_DOC_ID, 'cli_b', MEMBER_B)
  deliver(b, [a.applyLocalChange({ kind: 'item.create', item: buildListItem() })])
  return [a, b]
}

describe('createSharedDocument', () => {
  it('reads back an event created locally', () => {
    const doc = openCopy('cal', 'cli_a', MEMBER_A)

    doc.applyLocalChange({ kind: 'event.create', event: buildCalendarEvent() })

    expect(doc.readCalendarEvents()).toEqual([
      {
        ...buildCalendarEvent(),
        lastChangedBy: MEMBER_A,
        lastChangedAt: '2026-02-01T00:00:01.000Z',
      },
    ])
  })

  it('keeps both fields when two copies edit different fields of one event', () => {
    const [a, b] = calendarPair()
    if (!a || !b) throw new Error('missing copy')

    const fromA = a.applyLocalChange({ kind: 'event.edit', eventId, fields: { title: 'Gym' } })
    const fromB = b.applyLocalChange({ kind: 'event.edit', eventId, fields: { location: 'Pool' } })
    deliver(a, [fromB])
    deliver(b, [fromA])

    for (const doc of [a, b]) {
      expect(doc.readCalendarEvents()[0]).toMatchObject({ title: 'Gym', location: 'Pool' })
    }
  })

  it('converges to one title when two copies set the title at once', () => {
    const [a, b] = calendarPair()
    if (!a || !b) throw new Error('missing copy')

    const fromA = a.applyLocalChange({ kind: 'event.edit', eventId, fields: { title: 'One' } })
    const fromB = b.applyLocalChange({ kind: 'event.edit', eventId, fields: { title: 'Two' } })
    deliver(a, [fromB])
    deliver(b, [fromA])

    const titles = [a, b].map((doc) => doc.readCalendarEvents()[0]?.title)
    expect(titles[0]).toBe(titles[1])
    expect(['One', 'Two']).toContain(titles[0])
  })

  it('keeps both items when two copies add a list item at once', () => {
    const a = openCopy(LIST_DOC_ID, 'cli_a', MEMBER_A)
    const b = openCopy(LIST_DOC_ID, 'cli_b', MEMBER_B)
    const other = buildListItem({ id: toListItemId('itm_01HZX3K9M2Q7R8S5T6V0W1XY2B'), order: 'a1' })

    const fromA = a.applyLocalChange({ kind: 'item.create', item: buildListItem() })
    const fromB = b.applyLocalChange({ kind: 'item.create', item: other })
    deliver(a, [fromB])
    deliver(b, [fromA])

    for (const doc of [a, b]) {
      expect(doc.readListItems().map((item) => item.id)).toEqual([itemId, other.id])
    }
  })

  it('keeps the item hidden when one copy edits it after another copy deleted it', () => {
    const [a, b] = listPair()
    if (!a || !b) throw new Error('missing copy')

    const fromA = a.applyLocalChange({ kind: 'item.delete', itemId })
    const fromB = b.applyLocalChange({ kind: 'item.edit', itemId, fields: { title: 'Bread' } })
    deliver(a, [fromB])
    deliver(b, [fromA])

    for (const doc of [a, b]) {
      expect(doc.readListItems()[0]).toMatchObject({ deleted: true, title: 'Bread' })
    }
  })

  it('sets lastChangedBy and lastChangedAt on every local change', () => {
    const doc = openCopy('cal', 'cli_b', MEMBER_B)
    const stamps: unknown[] = []
    const record = (): void => {
      const event = doc.readCalendarEvents()[0]
      stamps.push(event?.lastChangedBy, event?.lastChangedAt)
    }

    doc.applyLocalChange({ kind: 'event.create', event: buildCalendarEvent() })
    record()
    doc.applyLocalChange({ kind: 'event.edit', eventId, fields: { title: 'Gym' } })
    record()
    doc.applyLocalChange({ kind: 'event.delete', eventId })
    record()

    expect(stamps).toEqual([
      MEMBER_B,
      '2026-02-01T00:00:01.000Z',
      MEMBER_B,
      '2026-02-01T00:00:02.000Z',
      MEMBER_B,
      '2026-02-01T00:00:03.000Z',
    ])
  })

  it('rejects a docId that is neither cal nor a list id', () => {
    const open = (docId: string): unknown =>
      createSharedDocument({
        docId,
        clock: stepClock(),
        actor: { memberId: null, clientId: 'cli_a' },
      })

    for (const docId of ['calendar', 'lst', 'evt_01HZX3K9M2Q7R8S5T6V0W1XY2A', '']) {
      expect(() => open(docId)).toThrow(AppError)
    }
    expect(() => open('nope')).toThrow(expect.objectContaining({ code: 'VALIDATION_FAILED' }))
  })

  it('returns an empty update for an edit or delete of an unknown or deleted id', () => {
    const doc = openCopy('cal', 'cli_a')
    const unknown = toEventId('evt_01HZX3K9M2Q7R8S5T6V0W1XY2Z')

    const first = doc.applyLocalChange({ kind: 'event.edit', eventId: unknown, fields: {} })
    const second = doc.applyLocalChange({ kind: 'event.delete', eventId: unknown })
    doc.applyLocalChange({ kind: 'event.create', event: buildCalendarEvent() })
    doc.applyLocalChange({ kind: 'event.delete', eventId })
    const third = doc.applyLocalChange({ kind: 'event.edit', eventId, fields: { title: 'X' } })

    expect([first.length, second.length, third.length]).toEqual([0, 0, 0])
    expect(doc.readCalendarEvents()[0]).toMatchObject({ title: 'Swimming', deleted: true })
  })
})
