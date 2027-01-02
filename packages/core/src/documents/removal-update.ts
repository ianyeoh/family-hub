import * as Y from 'yjs'
import type { SharedDocument } from './shared-document'

export function removeFieldUpdate(
  document: SharedDocument,
  root: 'events' | 'items',
  entityId: string,
  field: string,
): Uint8Array {
  const raw = new Y.Doc()
  Y.applyUpdate(raw, document.encodeState())
  let captured = new Uint8Array(0)
  raw.on('update', (update: Uint8Array) => {
    captured = Uint8Array.from(update)
  })
  raw.getMap<Y.Map<unknown>>(root).get(entityId)?.delete(field)
  return captured
}
