import { describe, expect, it } from 'vitest'
import {
  appendDocumentUpdate,
  loadDocumentState,
  lookupOriginRanges,
  originRangeKey,
} from '../src/index'
import { appendInput, range } from './document-fixtures'
import { createTestTable } from './create-test-table'
import { newHouseholdId } from './test-ids'

const ctx = await createTestTable()

describe('lookupOriginRanges', () => {
  it('finds the range that starts at or below each clock', async () => {
    const householdId = newHouseholdId()
    await appendDocumentUpdate(
      ctx,
      householdId,
      appendInput('cal', [range(1, 0, 4), range(1, 10, 2), range(2, 0, 1)]),
    )

    const found = await lookupOriginRanges(ctx, householdId, { docId: 'cal' }, [
      { client: 1, clock: 3 },
      { client: 1, clock: 11 },
      { client: 2, clock: 0 },
    ])

    expect(found).toEqual([range(1, 0, 4), range(1, 10, 2), range(2, 0, 1)])
  })

  it('returns null for a client with no range or a clock below every range', async () => {
    const householdId = newHouseholdId()
    await appendDocumentUpdate(ctx, householdId, appendInput('cal', [range(1, 5, 2)]))

    const found = await lookupOriginRanges(ctx, householdId, { docId: 'cal' }, [
      { client: 1, clock: 2 },
      { client: 9, clock: 0 },
    ])

    expect(found).toEqual([null, null])
  })

  it('does not find a range of another household or another document', async () => {
    const householdId = newHouseholdId()
    const other = newHouseholdId()
    await appendDocumentUpdate(ctx, other, appendInput('cal', [range(1, 0, 2)]))
    await appendDocumentUpdate(ctx, householdId, appendInput('cal', [range(3, 0, 2)]))

    const found = await lookupOriginRanges(ctx, householdId, { docId: 'cal' }, [
      { client: 1, clock: 0 },
    ])
    const sameKey = originRangeKey(other, 'cal', 1, 0)

    expect(found).toEqual([null])
    expect(sameKey.pk).not.toBe(originRangeKey(householdId, 'cal', 1, 0).pk)
  })

  it('returns an empty list for no ids', async () => {
    expect(await lookupOriginRanges(ctx, newHouseholdId(), { docId: 'cal' }, [])).toEqual([])
  })
})

describe('loadDocumentState', () => {
  it('returns seq 0, an empty snapshot and no updates for a document with no update', async () => {
    expect(await loadDocumentState(ctx, newHouseholdId(), { docId: 'cal' })).toEqual({
      seq: 0,
      snapshotSeq: 0,
      snapshot: new Uint8Array(0),
      updates: [],
    })
  })

  it('returns the updates after snapshotSeq in order', async () => {
    const householdId = newHouseholdId()
    for (let index = 0; index < 3; index += 1) {
      await appendDocumentUpdate(ctx, householdId, appendInput('cal'))
    }

    const state = await loadDocumentState(ctx, householdId, { docId: 'cal' })

    expect(state.seq).toBe(3)
    expect(state.updates.map((entry) => entry.seq)).toEqual([1, 2, 3])
    expect(state.updates[0]?.update).toEqual(Uint8Array.of(1, 2, 3))
  })
})
