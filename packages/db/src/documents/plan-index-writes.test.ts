import { toEventId, type OriginRange } from '@family-hub/core'
import { describe, expect, it } from 'vitest'
import { originRangeKey } from '../keys/origin-range-key'
import { newHouseholdId } from '../../test/test-ids'
import { range } from '../../test/document-fixtures'
import { planIndexWrites, type StoredIndex } from './plan-index-writes'

const householdId = newHouseholdId()
const target = { householdId, docId: 'cal' }

function stored(ranges: OriginRange[], ttls: Record<number, number> = {}): StoredIndex {
  return new Map(
    ranges.map((entry) => [
      originRangeKey(householdId, 'cal', entry.client, entry.clock).sk,
      {
        item: { ...(ttls[entry.clock] === undefined ? {} : { ttl: ttls[entry.clock] }) },
        range: entry,
      },
    ]),
  )
}

describe('F184 index write plan', () => {
  it('writes nothing when a live range sits inside a stored range of the same event', () => {
    const plan = planIndexWrites(target, stored([range(7, 0, 20)]), [range(7, 2, 16)])

    expect(plan.toWrite).toEqual([])
    expect([...plan.keptKeys]).toHaveLength(1)
  })

  it('keeps a longer stored range when a live range with the same start is shorter', () => {
    const current = stored([range(7, 0, 20), range(7, 5, 3)])

    const plan = planIndexWrites(target, current, [range(7, 0, 2)])

    expect(plan.toWrite).toEqual([])
  })

  it('widens a stored range when the live range with the same start is longer', () => {
    const plan = planIndexWrites(target, stored([range(7, 0, 3)]), [range(7, 0, 9)])

    expect(plan.toWrite).toEqual([range(7, 0, 9)])
  })

  it('writes a live range no stored range contains', () => {
    const plan = planIndexWrites(target, stored([range(7, 0, 4)]), [range(7, 10, 2)])

    expect(plan.toWrite).toEqual([range(7, 10, 2)])
  })

  it('writes the stored container without its ttl once a live range sits inside it', () => {
    const plan = planIndexWrites(target, stored([range(7, 0, 20)], { 0: 99 }), [
      range(7, 2, 4),
      range(7, 8, 4),
    ])

    expect(plan.toWrite).toEqual([range(7, 0, 20)])
  })

  it('writes a live range that another stored range starts inside of', () => {
    const current = stored([range(7, 0, 20), range(7, 6, 2)])

    const plan = planIndexWrites(target, current, [range(7, 2, 10)])

    expect(plan.toWrite).toEqual([range(7, 2, 10)])
  })

  it('keeps a longer stored range when a shorter live range has the same start and another stored range starts inside it', () => {
    const current = stored([range(7, 0, 20), range(7, 1, 1)])

    const plan = planIndexWrites(target, current, [range(7, 0, 2)])

    expect(plan.toWrite).toEqual([])
  })

  it('replaces a stored range of another event that has the same start and length', () => {
    const previous: OriginRange = {
      ...range(7, 0, 3),
      eventId: toEventId('evt_01HZX3K9M2Q7R8S5T6V0W1XY2Z'),
    }

    const plan = planIndexWrites(target, stored([previous]), [range(7, 0, 3)])

    expect(plan.toWrite).toEqual([range(7, 0, 3)])
  })

  it('does not treat a range of another client as a container', () => {
    const plan = planIndexWrites(target, stored([range(8, 0, 20)]), [range(7, 2, 4)])

    expect(plan.toWrite).toEqual([range(7, 2, 4)])
  })
})
