import * as Y from 'yjs'
import type { SharedDocument } from './shared-document'

type Root = 'events' | 'items'

function captureUpdate(document: SharedDocument, edit: (raw: Y.Doc) => void): Uint8Array {
  const raw = new Y.Doc()
  Y.applyUpdate(raw, document.encodeState())
  let captured = new Uint8Array(0)
  raw.on('update', (update: Uint8Array) => {
    captured = Uint8Array.from(update)
  })
  edit(raw)
  return captured
}

export function removeFieldUpdate(
  document: SharedDocument,
  root: Root,
  entityId: string,
  field: string,
): Uint8Array {
  return captureUpdate(document, (raw) =>
    raw.getMap<Y.Map<unknown>>(root).get(entityId)?.delete(field),
  )
}

export function removeEntityUpdate(
  document: SharedDocument,
  root: Root,
  entityId: string,
): Uint8Array {
  return captureUpdate(document, (raw) => {
    raw.getMap<Y.Map<unknown>>(root).delete(entityId)
  })
}
