import { describe, expect, it } from 'vitest'
import { compactDocument, loadDocumentState } from '../src/index'
import { appendEvents } from './compaction-fixtures'
import { createTestTable } from './create-test-table'
import { NOW } from './document-fixtures'
import { newHouseholdId } from './test-ids'

const ctx = await createTestTable()

describe('F78 loadDocumentState upToSeq', () => {
  it('loads state up to a given seq', async () => {
    const householdId = newHouseholdId()
    await appendEvents(ctx, householdId, 5)

    const state = await loadDocumentState(ctx, householdId, { docId: 'cal', upToSeq: 3 })

    expect(state.updates.map((stored) => stored.seq)).toEqual([1, 2, 3])
    expect(state.seq).toBe(5)
  })

  it('loads no updates when the seq is below the snapshot', async () => {
    const householdId = newHouseholdId()
    const document = await appendEvents(ctx, householdId, 200)
    await compactDocument({ householdId, docId: 'cal' }, { ctx, clock: { now: () => NOW } })
    await appendEvents(ctx, householdId, 3, document)

    const state = await loadDocumentState(ctx, householdId, { docId: 'cal', upToSeq: 150 })

    expect(state.snapshotSeq).toBe(200)
    expect(state.updates).toEqual([])
  })
})
