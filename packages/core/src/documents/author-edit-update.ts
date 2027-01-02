import type { Clock } from '../domain/clock'
import { createSharedDocument, type DocumentActor } from './create-shared-document'
import type { DocumentChange } from './document-change'

export interface DocumentState {
  docId: string
  snapshot: Uint8Array | null
  tail: Uint8Array[]
}

export interface EditRequest {
  change: DocumentChange
  actor: DocumentActor
  clock: Clock
}

export function authorEditUpdate(state: DocumentState, edit: EditRequest): Uint8Array {
  const document = createSharedDocument({
    docId: state.docId,
    clock: edit.clock,
    actor: edit.actor,
    ...(state.snapshot ? { state: state.snapshot } : {}),
  })
  for (const update of state.tail) document.applyRemoteUpdate(update)
  return document.applyLocalChange(edit.change)
}
