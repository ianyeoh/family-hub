import * as Y from 'yjs'
import baseState from '../fixtures/calendar-2000-yjs.b64'
import tailUpdates from '../tail-updates.json'
import { COMPACTION_UPDATE_THRESHOLD, DOC_ID } from './log/config.ts'
import { buildRanges } from './log/build-ranges.ts'
import { docKey, pk, rangeSk, updatePrefix, updateSk } from './log/keys.ts'
import { readSnapshot, snapshotItems } from './log/snapshot.ts'
import * as store from './log/store.ts'
import { validateUpdate, type Principal } from './log/validate-update.ts'
import { SeqConflict } from './log/store.ts'

const now = () => performance.now()
const round = (ms: number) => Math.round(ms * 100) / 100
const fixtureState = () => Buffer.from(baseState.trim(), 'base64')

type LogEvent =
  | { mode: 'seed'; index: boolean }
  | { mode: 'append'; updateBase64: string; principal: Principal }
  | { mode: 'load' }
  | { mode: 'compact' }

async function seed(withIndex: boolean) {
  const start = now()
  const state = fixtureState()
  const doc = new Y.Doc()
  Y.applyUpdate(doc, state)
  if (withIndex) await store.batchPut(buildRanges(doc).map((r) => ({ pk, sk: rangeSk(r.client, r.start), ...r })))
  const stale = (await store.queryAll(updatePrefix)).map((r) => ({ pk, sk: String(r.sk) }))
  await store.batchDelete(stale)
  const tail = tailUpdates.map((b64, i) => ({ pk, sk: updateSk(i + 1), update: Buffer.from(b64, 'base64'), by: 'seed', at: 0 }))
  await store.batchPut([...snapshotItems(state, 0), ...tail, { ...docKey, seq: tail.length, snapshotSeq: 0, updatedAt: 0 }])
  return { seedMs: round(now() - start), tail: tail.length, indexed: withIndex }
}

async function append(event: Extract<LogEvent, { mode: 'append' }>) {
  const start = now()
  const update = Buffer.from(event.updateBase64, 'base64')
  for (let attempt = 1; attempt <= 3; attempt++) {
    const metaStart = now()
    const [meta, verdictResult] = await Promise.all([store.getDocMeta(), validate(update, event.principal)])
    const readValidateMs = now() - metaStart
    if (!verdictResult.verdict.accepted) return { accepted: false, reason: verdictResult.verdict.reason, readValidateMs: round(readValidateMs), validateMs: round(verdictResult.ms), totalMs: round(now() - start), attempt }
    const writeStart = now()
    try {
      const seq = await store.appendUpdate({ meta, update, by: event.principal.memberId, ranges: verdictResult.verdict.newRanges })
      return { accepted: true, seq, readValidateMs: round(readValidateMs), validateMs: round(verdictResult.ms), writeMs: round(now() - writeStart), totalMs: round(now() - start), attempt }
    } catch (error) {
      if (!(error instanceof SeqConflict)) throw error
    }
  }
  return { accepted: false, reason: 'SEQ_CONFLICT_RETRIES', totalMs: round(now() - start) }
}

async function validate(update: Uint8Array, principal: Principal) {
  const start = now()
  const verdict = await validateUpdate({ update, principal, lookup: store.lookupRange })
  return { verdict, ms: now() - start }
}

async function loadDocument() {
  const meta = await store.getDocMeta()
  const snapshot = await readSnapshot(meta.snapshotSeq)
  const tailStart = now()
  const tail = await store.tailAfter(meta.snapshotSeq)
  const tailReadMs = now() - tailStart
  const applyStart = now()
  const doc = new Y.Doc()
  Y.applyUpdate(doc, snapshot.state)
  for (const row of tail) Y.applyUpdate(doc, row.update)
  return { doc, meta, snapshot, tail, tailReadMs, applyMs: now() - applyStart }
}

async function load() {
  const start = now()
  const loaded = await loadDocument()
  return {
    events: loaded.doc.getMap('events').size,
    snapshotChunks: loaded.snapshot.chunks,
    snapshotZippedBytes: loaded.snapshot.zippedBytes,
    snapshotRawBytes: loaded.snapshot.state.byteLength,
    tailUpdates: loaded.tail.length,
    snapshotReadMs: round(loaded.snapshot.readMs),
    gunzipMs: round(loaded.snapshot.gunzipMs),
    tailReadMs: round(loaded.tailReadMs),
    applyMs: round(loaded.applyMs),
    totalMs: round(now() - start),
  }
}

async function compact() {
  const start = now()
  const loaded = await loadDocument()
  const lastSeq = loaded.meta.seq
  const encodeStart = now()
  const state = Y.encodeStateAsUpdate(loaded.doc)
  const encodeMs = now() - encodeStart
  const writeStart = now()
  const items = snapshotItems(state, lastSeq)
  await store.batchPut(items)
  await store.setSnapshotSeq(loaded.meta.snapshotSeq, lastSeq)
  const ttl = Math.floor(Date.now() / 1000) + 3 * 86400
  for (let i = 0; i < loaded.tail.length; i += 25) {
    await Promise.all(loaded.tail.slice(i, i + 25).map((row) => store.setTtl(updateSk(row.seq), ttl)))
  }
  return {
    eligible: loaded.tail.length >= COMPACTION_UPDATE_THRESHOLD,
    tailUpdates: loaded.tail.length,
    stateBytes: state.byteLength,
    snapshotChunks: items.length,
    largestItemBytes: Math.max(...items.map((i) => (i.data as Uint8Array).byteLength)),
    loadMs: round(loaded.applyMs + loaded.snapshot.readMs + loaded.snapshot.gunzipMs + loaded.tailReadMs),
    encodeMs: round(encodeMs),
    writeMs: round(now() - writeStart),
    compactMs: round(now() - start),
  }
}

export async function handler(event: LogEvent) {
  if (event.mode === 'seed') return seed(event.index)
  if (event.mode === 'append') return append(event)
  if (event.mode === 'load') return load()
  return compact()
}

export const DOCUMENT_ID = DOC_ID
