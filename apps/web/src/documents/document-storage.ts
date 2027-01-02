import type { IsoInstant } from '@family-hub/core'

export interface StoredDocument {
  state: Uint8Array
  seq: number
}

export interface PendingUpdate {
  key: number
  docId: string
  update: Uint8Array
  createdAt: IsoInstant
}

export interface LocalChangeCommit {
  docId: string
  state: Uint8Array
  seq: number
  update: Uint8Array
}

export interface RemoteCommit {
  docId: string
  state: Uint8Array
  seq: number
  dropPending?: boolean
}

export interface DocumentStorage {
  loadDocument(docId: string): Promise<StoredDocument | null>
  commitLocalChange(commit: LocalChangeCommit): Promise<number>
  commitRemote(commit: RemoteCommit): Promise<void>
  listPending(docId: string): Promise<PendingUpdate[]>
  removePending(key: number): Promise<void>
}
