import { describe, expect, it } from 'vitest'
import { compactDocument, getDocumentMeta } from '../src/index'
import { appendEvents } from './compaction-fixtures'
import { createTestTable } from './create-test-table'
import { NOW } from './document-fixtures'
import { newHouseholdId } from './test-ids'

const ctx = await createTestTable()
const deps = { ctx, clock: { now: (): string => NOW } }

describe('F79 forced compaction', () => {
  it('compacts a document with 3 new updates when force is true', async () => {
    const householdId = newHouseholdId()
    await appendEvents(ctx, householdId, 3)

    const result = await compactDocument({ householdId, docId: 'cal', force: true }, deps)

    expect(result).toEqual({ compacted: true, snapshotSeq: 3 })
    expect((await getDocumentMeta(ctx, householdId, 'cal'))?.snapshotSeq).toBe(3)
  })

  it('does not compact a document with 3 new updates when force is false', async () => {
    const householdId = newHouseholdId()
    await appendEvents(ctx, householdId, 3)

    const result = await compactDocument({ householdId, docId: 'cal', force: false }, deps)

    expect(result).toEqual({ compacted: false })
    expect((await getDocumentMeta(ctx, householdId, 'cal'))?.snapshotSeq).toBe(0)
  })

  it('does not compact when force is true and no update is newer than the snapshot', async () => {
    const householdId = newHouseholdId()
    const document = await appendEvents(ctx, householdId, 3)
    await compactDocument({ householdId, docId: 'cal', force: true }, deps)

    const result = await compactDocument({ householdId, docId: 'cal', force: true }, deps)

    expect(result).toEqual({ compacted: false })
    await appendEvents(ctx, householdId, 1, document)
    expect(await compactDocument({ householdId, docId: 'cal', force: true }, deps)).toEqual({
      compacted: true,
      snapshotSeq: 4,
    })
  })
})
