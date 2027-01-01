import { createSharedDocument } from '@family-hub/core'

export interface MergeDocumentStateInput {
  docId: string
  snapshot: Uint8Array | null
  updates: Uint8Array[]
}

const EPOCH = new Date(0).toISOString()

export function mergeDocumentState(input: MergeDocumentStateInput): Uint8Array {
  const document = createSharedDocument({
    docId: input.docId,
    clock: { now: () => EPOCH },
    actor: { memberId: null, clientId: 'compaction' },
    ...(input.snapshot === null ? {} : { state: input.snapshot }),
  })
  for (const update of input.updates) document.applyRemoteUpdate(update)
  return document.encodeState()
}
