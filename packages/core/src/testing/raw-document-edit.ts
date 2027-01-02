import * as Y from 'yjs'
import type { SharedDocument } from '../documents/shared-document'
import { eventId } from './check-fixtures'

export function rawChange(doc: SharedDocument, run: (raw: Y.Doc) => void): Uint8Array {
  const raw = new Y.Doc()
  Y.applyUpdate(raw, doc.encodeState())
  let captured: Uint8Array = new Uint8Array(0)
  raw.on('update', (update: Uint8Array) => {
    captured = update
  })
  run(raw)
  return captured
}

export function eventEntry(raw: Y.Doc): Y.Map<unknown> {
  const entry = raw.getMap<Y.Map<unknown>>('events').get(eventId)
  if (!entry) throw new Error('missing event')
  return entry
}
