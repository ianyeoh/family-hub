export interface SnapshotAddress {
  householdId: string
  docId: string
  snapshotSeq: number
}

export interface SnapshotStore {
  read(address: SnapshotAddress): Promise<Uint8Array | null>
  write(input: SnapshotAddress & { bytes: Uint8Array }): Promise<void>
}
