import * as Y from 'yjs'
import fixtureBase64 from '../fixtures/calendar-2000-yjs.b64'

type AppendEvent = { mode: 'append'; updateBase64: string }
type CompactEvent = { mode: 'compact' }

const now = () => performance.now()
const round = (ms: number) => Math.round(ms * 100) / 100

function loadFixture(): { doc: Y.Doc; decodeMs: number; loadMs: number } {
  const decodeStart = now()
  const state = Buffer.from(fixtureBase64, 'base64')
  const decodeMs = now() - decodeStart
  const loadStart = now()
  const doc = new Y.Doc()
  Y.applyUpdate(doc, state)
  return { doc, decodeMs, loadMs: now() - loadStart }
}

function touchesMeta(transaction: Y.Transaction, meta: Y.Map<unknown>): boolean {
  return transaction.changed.has(meta) || transaction.changedParentTypes.has(meta)
}

function append(event: AppendEvent) {
  const { doc, decodeMs, loadMs } = loadFixture()
  const meta = doc.getMap('meta')
  let metaTouched = false
  doc.on('afterTransaction', (transaction: Y.Transaction) => {
    metaTouched = metaTouched || touchesMeta(transaction, meta)
  })
  const update = Buffer.from(event.updateBase64, 'base64')
  const applyStart = now()
  Y.applyUpdate(doc, update)
  const applyMs = now() - applyStart
  const ruleStart = now()
  const accepted = !metaTouched
  const reason = accepted ? null : 'META_KEY_CHANGED'
  const ruleCheckMs = now() - ruleStart
  const encodeStart = now()
  const encodedBytes = Y.encodeStateAsUpdate(doc).byteLength
  const encodeMs = now() - encodeStart
  return {
    accepted,
    reason,
    encodedBytes,
    decodeMs: round(decodeMs),
    loadMs: round(loadMs),
    applyMs: round(applyMs),
    ruleCheckMs: round(ruleCheckMs),
    encodeMs: round(encodeMs),
  }
}

function compact() {
  const { doc } = loadFixture()
  const start = now()
  const before = Y.encodeStateAsUpdate(doc).byteLength
  const fresh = new Y.Doc()
  Y.applyUpdate(fresh, Y.encodeStateAsUpdate(doc))
  const after = Y.encodeStateAsUpdate(fresh).byteLength
  return { compactMs: round(now() - start), beforeBytes: before, afterBytes: after }
}

export async function handler(event: AppendEvent | CompactEvent) {
  return event.mode === 'compact' ? compact() : append(event)
}
