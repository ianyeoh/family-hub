import { UPDATE_TTL_AFTER_COMPACTION_SECONDS } from '@family-hub/core'
import { describe, expect, it } from 'vitest'
import { compactDocument, getDocumentMeta } from '../src/index'
import { itemsWithPrefix } from './compaction-fixtures'
import { createTestTable } from './create-test-table'
import { NOW } from './document-fixtures'
import { indexItems, seedCalendar, withoutTtl } from './index-fixtures'
import { newHouseholdId } from './test-ids'

const ctx = await createTestTable()
const deps = { ctx, clock: { now: (): string => NOW } }
const EXPECTED_TTL = Date.parse(NOW) / 1000 + UPDATE_TTL_AFTER_COMPACTION_SECONDS

describe('F346 compaction runs the tail ttl writes and the index rebuild together', () => {
  it('leaves every tail update and every replaced range with the same ttl, and the snapshot moved first', async () => {
    const householdId = newHouseholdId()
    await seedCalendar(ctx, householdId, 1, 199)

    const result = await compactDocument({ householdId, docId: 'cal' }, deps)

    expect(result).toEqual({ compacted: true, snapshotSeq: 200 })
    expect((await getDocumentMeta(ctx, householdId, 'cal'))?.snapshotSeq).toBe(200)
    const updates = await itemsWithPrefix(ctx, householdId, 'UPD#cal#')
    expect(updates).toHaveLength(200)
    expect(updates.every((item) => item['ttl'] === EXPECTED_TTL)).toBe(true)
    const ranges = await indexItems(ctx, householdId)
    expect(ranges.filter((item) => item['ttl'] !== undefined)).toHaveLength(198)
    expect(
      ranges
        .filter((item) => item['ttl'] !== undefined)
        .every((item) => item['ttl'] === EXPECTED_TTL),
    ).toBe(true)
    expect(withoutTtl(ranges)).toHaveLength(2)
  })

  it('leaves the same state when the same compaction runs again', async () => {
    const householdId = newHouseholdId()
    await seedCalendar(ctx, householdId, 1, 199)
    await compactDocument({ householdId, docId: 'cal' }, deps)
    const updates = await itemsWithPrefix(ctx, householdId, 'UPD#cal#')
    const ranges = await indexItems(ctx, householdId)

    await compactDocument({ householdId, docId: 'cal', force: true }, deps)

    expect(await itemsWithPrefix(ctx, householdId, 'UPD#cal#')).toEqual(updates)
    expect(await indexItems(ctx, householdId)).toEqual(ranges)
  })
})
