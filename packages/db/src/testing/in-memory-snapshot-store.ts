import type { SnapshotAddress, SnapshotStore } from '../documents/snapshot-store'

function addressKey({ householdId, docId, snapshotSeq }: SnapshotAddress): string {
  return `${householdId}|${docId}|${String(snapshotSeq)}`
}

export function createInMemorySnapshotStore(): SnapshotStore {
  const snapshots = new Map<string, Uint8Array>()
  return {
    read: (address): Promise<Uint8Array | null> =>
      Promise.resolve(snapshots.get(addressKey(address)) ?? null),
    write: ({ bytes, ...address }): Promise<void> => {
      snapshots.set(addressKey(address), bytes)
      return Promise.resolve()
    },
  }
}
