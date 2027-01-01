import { describe, expect, it } from 'vitest'
import { createInMemorySnapshotStore } from './in-memory-snapshot-store'

const HH = 'hh_01HZX3K9M2Q7R8S5T6V0W1XY2Z'
const OTHER_HH = 'hh_01HZX3K9M2Q7R8S5T6V0W1XY2Y'

describe('in-memory snapshot store', () => {
  it('returns the bytes written for the same document and snapshot', async () => {
    const store = createInMemorySnapshotStore()
    await store.write({ householdId: HH, docId: 'cal', snapshotSeq: 5, bytes: Uint8Array.of(1, 2) })

    expect(await store.read({ householdId: HH, docId: 'cal', snapshotSeq: 5 })).toEqual(
      Uint8Array.of(1, 2),
    )
  })

  it('returns null for a snapshot that was never written', async () => {
    const store = createInMemorySnapshotStore()

    expect(await store.read({ householdId: HH, docId: 'cal', snapshotSeq: 5 })).toBeNull()
  })

  it('keeps households apart', async () => {
    const store = createInMemorySnapshotStore()
    await store.write({ householdId: HH, docId: 'cal', snapshotSeq: 1, bytes: Uint8Array.of(9) })

    expect(await store.read({ householdId: OTHER_HH, docId: 'cal', snapshotSeq: 1 })).toBeNull()
  })
})
