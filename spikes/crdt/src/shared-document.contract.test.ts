import { describe, expect, it } from 'vitest'
import { libraries } from './factory.ts'
import { allEqual, makeReplicas } from './test-support.ts'
import type { Library } from './shared-document.ts'

const stamp = (by: string, at: string) => ({ by, at })

function listPair(library: Library) {
  const [a, b] = makeReplicas(library, 'list', 2)
  const add = (replica: typeof a, id: string, title: string, order: string) =>
    replica.doc.applyLocalChange({
      ...stamp(replica.ctx.clientId, '2027-01-01T00:00:00Z'),
      kind: 'item.add',
      itemId: id,
      title,
      order,
    })
  return { a, b, add }
}

function calendarPair(library: Library) {
  const [a, b] = makeReplicas(library, 'calendar', 2)
  const created = a.doc.applyLocalChange({
    ...stamp('cli_1', '2027-01-01T00:00:00Z'),
    kind: 'event.add',
    eventId: 'evt1',
    event: {
      title: 'Piano',
      startUtc: '2027-03-01T09:00:00.000Z',
      endUtc: '2027-03-01T10:00:00.000Z',
    },
  })
  b.doc.applyRemoteUpdate(created)
  return { a, b }
}

describe.each(libraries)('SharedDocument (%s)', (library) => {
  it('shows an added item on a second client after it applies the update', () => {
    const { a, b, add } = listPair(library)
    b.doc.applyRemoteUpdate(add(a, 'i1', 'Milk', 'a0'))
    expect(b.doc.readListItems()).toMatchObject([
      { id: 'i1', title: 'Milk', done: false, deleted: false },
    ])
  })

  it('keeps both edits when two clients rename different items at once', () => {
    const { a, b, add } = listPair(library)
    b.doc.applyRemoteUpdate(add(a, 'i1', 'Milk', 'a0'))
    a.doc.applyRemoteUpdate(add(b, 'i2', 'Eggs', 'a1'))
    const u1 = a.doc.applyLocalChange({
      ...stamp('cli_1', '2027-01-01T00:00:01Z'),
      kind: 'item.rename',
      itemId: 'i1',
      title: 'Oat milk',
    })
    const u2 = b.doc.applyLocalChange({
      ...stamp('cli_2', '2027-01-01T00:00:01Z'),
      kind: 'item.rename',
      itemId: 'i2',
      title: 'Free-range eggs',
    })
    a.doc.applyRemoteUpdate(u2)
    b.doc.applyRemoteUpdate(u1)
    expect(allEqual([a.doc, b.doc], 'list')).toBe(true)
    expect(a.doc.readListItems().map((item) => item.title)).toEqual(['Oat milk', 'Free-range eggs'])
  })

  it('keeps one title and both a tick and a rename when two clients edit one item', () => {
    const { a, b, add } = listPair(library)
    b.doc.applyRemoteUpdate(add(a, 'i1', 'Milk', 'a0'))
    const u1 = a.doc.applyLocalChange({
      ...stamp('cli_1', '2027-01-01T00:00:01Z'),
      kind: 'item.tick',
      itemId: 'i1',
      done: true,
    })
    const u2 = b.doc.applyLocalChange({
      ...stamp('cli_2', '2027-01-01T00:00:01Z'),
      kind: 'item.rename',
      itemId: 'i1',
      title: 'Soy milk',
    })
    a.doc.applyRemoteUpdate(u2)
    b.doc.applyRemoteUpdate(u1)
    expect(a.doc.readListItems()[0]).toMatchObject({
      done: true,
      doneBy: 'cli_1',
      title: 'Soy milk',
    })
    expect(allEqual([a.doc, b.doc], 'list')).toBe(true)
  })

  it('ignores a duplicated update', () => {
    const { a, b, add } = listPair(library)
    const update = add(a, 'i1', 'Milk', 'a0')
    b.doc.applyRemoteUpdate(update)
    b.doc.applyRemoteUpdate(update)
    expect(b.doc.readListItems()).toHaveLength(1)
  })

  it('applies updates that arrive in reverse order', () => {
    const { a, b, add } = listPair(library)
    const first = add(a, 'i1', 'Milk', 'a0')
    const second = a.doc.applyLocalChange({
      ...stamp('cli_1', '2027-01-01T00:00:01Z'),
      kind: 'item.rename',
      itemId: 'i1',
      title: 'Oat milk',
    })
    b.doc.applyRemoteUpdate(second)
    b.doc.applyRemoteUpdate(first)
    expect(b.doc.readListItems()[0].title).toBe('Oat milk')
  })

  it('orders items by the order string and breaks ties by id', () => {
    const { a, add } = listPair(library)
    add(a, 'z', 'Last', 'a2')
    add(a, 'y', 'Tie second', 'a1')
    add(a, 'x', 'Tie first', 'a1')
    add(a, 'w', 'First', 'a0')
    expect(a.doc.readListItems().map((item) => item.id)).toEqual(['w', 'x', 'y', 'z'])
  })

  it('moves an item by setting a new order string', () => {
    const { a, add } = listPair(library)
    add(a, 'i1', 'One', 'a0')
    add(a, 'i2', 'Two', 'a1')
    a.doc.applyLocalChange({
      ...stamp('cli_1', '2027-01-01T00:00:01Z'),
      kind: 'item.move',
      itemId: 'i2',
      order: 'Zz',
    })
    expect(a.doc.readListItems().map((item) => item.id)).toEqual(['i2', 'i1'])
  })

  it('marks a deleted item and keeps it in the list', () => {
    const { a, add } = listPair(library)
    add(a, 'i1', 'One', 'a0')
    a.doc.applyLocalChange({
      ...stamp('cli_1', '2027-01-01T00:00:09Z'),
      kind: 'item.delete',
      itemId: 'i1',
    })
    expect(a.doc.readListItems()[0]).toMatchObject({
      deleted: true,
      deletedAt: '2027-01-01T00:00:09Z',
    })
  })

  it('removes a purged item from the list', () => {
    const { a, b, add } = listPair(library)
    b.doc.applyRemoteUpdate(add(a, 'i1', 'One', 'a0'))
    const purge = a.doc.applyLocalChange({
      ...stamp('cli_1', '2027-01-01T00:00:09Z'),
      kind: 'item.purge',
      itemId: 'i1',
    })
    b.doc.applyRemoteUpdate(purge)
    expect(b.doc.readListItems()).toEqual([])
  })

  it('drops an edit to an item the same client already purged', () => {
    const { a, add } = listPair(library)
    add(a, 'i1', 'One', 'a0')
    a.doc.applyLocalChange({
      ...stamp('cli_1', '2027-01-01T00:00:09Z'),
      kind: 'item.purge',
      itemId: 'i1',
    })
    const update = a.doc.applyLocalChange({
      ...stamp('cli_1', '2027-01-01T00:00:10Z'),
      kind: 'item.rename',
      itemId: 'i1',
      title: 'Ghost',
    })
    expect(update.byteLength).toBe(0)
    expect(a.doc.readListItems()).toEqual([])
  })

  it('rebuilds the same list from encoded state', () => {
    const { a, add } = listPair(library)
    add(a, 'i1', 'One', 'a0')
    add(a, 'i2', 'Two', 'a1')
    const [fresh] = makeReplicas(library, 'list', 1)
    fresh.doc.applyRemoteUpdate(a.doc.encodeState())
    expect(allEqual([a.doc, fresh.doc], 'list')).toBe(true)
  })

  it('keeps both a title and a location edit made on one event at once', () => {
    const { a, b } = calendarPair(library)
    const u1 = a.doc.applyLocalChange({
      ...stamp('cli_1', '2027-01-01T00:00:01Z'),
      kind: 'event.setField',
      eventId: 'evt1',
      field: 'title',
      value: 'Piano lesson',
    })
    const u2 = b.doc.applyLocalChange({
      ...stamp('cli_2', '2027-01-01T00:00:01Z'),
      kind: 'event.setField',
      eventId: 'evt1',
      field: 'location',
      value: 'Room 4',
    })
    a.doc.applyRemoteUpdate(u2)
    b.doc.applyRemoteUpdate(u1)
    expect(a.doc.readCalendarEvents()[0]).toMatchObject({
      title: 'Piano lesson',
      location: 'Room 4',
    })
    expect(allEqual([a.doc, b.doc], 'calendar')).toBe(true)
  })

  it('picks one title on both clients when both set the title at once', () => {
    const { a, b } = calendarPair(library)
    const u1 = a.doc.applyLocalChange({
      ...stamp('cli_1', '2027-01-01T00:00:01Z'),
      kind: 'event.setField',
      eventId: 'evt1',
      field: 'title',
      value: 'One',
    })
    const u2 = b.doc.applyLocalChange({
      ...stamp('cli_2', '2027-01-01T00:00:01Z'),
      kind: 'event.setField',
      eventId: 'evt1',
      field: 'title',
      value: 'Two',
    })
    a.doc.applyRemoteUpdate(u2)
    b.doc.applyRemoteUpdate(u1)
    expect(a.doc.readCalendarEvents()[0].title).toBe(b.doc.readCalendarEvents()[0].title)
    expect(['One', 'Two']).toContain(a.doc.readCalendarEvents()[0].title)
  })

  it('stores an exdate and an override by occurrence key', () => {
    const { a } = calendarPair(library)
    a.doc.applyLocalChange({
      ...stamp('cli_1', '2027-01-01T00:00:02Z'),
      kind: 'event.addExdate',
      eventId: 'evt1',
      key: '2027-04-19T09:00:00.000Z',
    })
    a.doc.applyLocalChange({
      ...stamp('cli_1', '2027-01-01T00:00:03Z'),
      kind: 'event.setOverride',
      eventId: 'evt1',
      key: '2027-03-29T09:00:00.000Z',
      fields: { startUtc: '2027-03-29T10:00:00.000Z' },
    })
    expect(a.doc.readCalendarEvents()[0]).toMatchObject({
      exdates: ['2027-04-19T09:00:00.000Z'],
      overrides: { '2027-03-29T09:00:00.000Z': { startUtc: '2027-03-29T10:00:00.000Z' } },
    })
  })

  it('keeps an added exdate and an override edit made on different clients at once', () => {
    const { a, b } = calendarPair(library)
    const u1 = a.doc.applyLocalChange({
      ...stamp('cli_1', '2027-01-01T00:00:02Z'),
      kind: 'event.addExdate',
      eventId: 'evt1',
      key: 'k1',
    })
    const u2 = b.doc.applyLocalChange({
      ...stamp('cli_2', '2027-01-01T00:00:02Z'),
      kind: 'event.setOverride',
      eventId: 'evt1',
      key: 'k2',
      fields: { title: 'Moved' },
    })
    a.doc.applyRemoteUpdate(u2)
    b.doc.applyRemoteUpdate(u1)
    expect(a.doc.readCalendarEvents()[0]).toMatchObject({
      exdates: ['k1'],
      overrides: { k2: { title: 'Moved' } },
    })
    expect(allEqual([a.doc, b.doc], 'calendar')).toBe(true)
  })
})

describe('both libraries', () => {
  it('give the same list for the same change sequence', () => {
    const lists = libraries.map((library) => {
      const { a, add } = listPair(library)
      add(a, 'i1', 'One', 'a0')
      add(a, 'i2', 'Two', 'a1')
      a.doc.applyLocalChange({
        ...stamp('cli_1', '2027-01-01T00:00:01Z'),
        kind: 'item.tick',
        itemId: 'i1',
        done: true,
      })
      return a.doc.readListItems()
    })
    expect(lists[0]).toEqual(lists[1])
  })
})
