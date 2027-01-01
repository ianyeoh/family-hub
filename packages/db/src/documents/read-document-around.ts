import { createSharedDocument, type SharedDocument } from '@family-hub/core'
import type { DocumentState } from './load-document-state'

const EPOCH = new Date(0).toISOString()
const PROJECTOR_CLIENT_ID = 'projector'

export interface DocumentAround {
  before: SharedDocument
  after: SharedDocument
}

function open(docId: string, state: Uint8Array): SharedDocument {
  return createSharedDocument({
    docId,
    clock: { now: () => EPOCH },
    actor: { memberId: null, clientId: PROJECTOR_CLIENT_ID },
    ...(state.length === 0 ? {} : { state }),
  })
}

export function readDocumentThrough(input: {
  docId: string
  state: DocumentState
  throughSeq: number
}): SharedDocument {
  const document = open(input.docId, input.state.snapshot)
  for (const stored of input.state.updates) {
    if (stored.seq <= input.throughSeq) document.applyRemoteUpdate(stored.update)
  }
  return document
}

export function readDocumentAround(input: {
  docId: string
  state: DocumentState
  seq: number
  update: Uint8Array
}): DocumentAround {
  const { docId, state, seq, update } = input
  const before = readDocumentThrough({ docId, state, throughSeq: seq - 1 })
  const after = open(docId, before.encodeState())
  after.applyRemoteUpdate(update)
  return { before, after }
}
