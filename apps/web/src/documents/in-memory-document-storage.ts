import type { Clock } from '@family-hub/core'
import type { DocumentStorage, PendingUpdate, StoredDocument } from './document-storage'

export function createInMemoryDocumentStorage(options: { clock: Clock }): DocumentStorage {
  const documents = new Map<string, StoredDocument>()
  let pending: PendingUpdate[] = []
  let lastKey = 0

  return {
    loadDocument: (docId): Promise<StoredDocument | null> => {
      const stored = documents.get(docId)
      return Promise.resolve(stored ? { state: stored.state.slice(), seq: stored.seq } : null)
    },
    commitLocalChange: ({ docId, state, seq, update }): Promise<number> => {
      documents.set(docId, { state: state.slice(), seq })
      lastKey += 1
      pending.push({
        key: lastKey,
        docId,
        update: update.slice(),
        createdAt: options.clock.now(),
      })
      return Promise.resolve(lastKey)
    },
    commitRemote: ({ docId, state, seq, dropPending }): Promise<void> => {
      documents.set(docId, { state: state.slice(), seq })
      if (dropPending === true) pending = pending.filter((entry) => entry.docId !== docId)
      return Promise.resolve()
    },
    listPending: (docId): Promise<PendingUpdate[]> =>
      Promise.resolve(pending.filter((entry) => entry.docId === docId).map((e) => ({ ...e }))),
    removePending: (key): Promise<void> => {
      pending = pending.filter((entry) => entry.key !== key)
      return Promise.resolve()
    },
  }
}
