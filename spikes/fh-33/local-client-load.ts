import { readFileSync } from 'node:fs'
import { gunzipSync, gzipSync } from 'node:zlib'
import * as Y from 'yjs'

const state = Buffer.from(readFileSync('fixtures/calendar-2000-yjs.b64', 'utf8').trim(), 'base64')
const zipped = gzipSync(state)
const tail: string[] = JSON.parse(readFileSync('tail-updates.json', 'utf8'))
const tailBytes = tail.map((t) => Buffer.from(t, 'base64'))
const pct = (v: number[], p: number) => [...v].sort((a, b) => a - b)[Math.ceil((p / 100) * v.length) - 1]
const runs: number[] = []
const parts = { gunzip: [] as number[], snapshot: [] as number[], tail: [] as number[] }
for (let i = 0; i < 20; i++) {
  const t0 = performance.now()
  const raw = gunzipSync(zipped)
  const t1 = performance.now()
  const doc = new Y.Doc()
  Y.applyUpdate(doc, raw)
  const t2 = performance.now()
  for (const u of tailBytes) Y.applyUpdate(doc, u)
  const t3 = performance.now()
  parts.gunzip.push(t1 - t0); parts.snapshot.push(t2 - t1); parts.tail.push(t3 - t2); runs.push(t3 - t0)
}
const r = (x: number) => Math.round(x * 10) / 10
console.log(JSON.stringify({ zippedBytes: zipped.length, rawBytes: state.length, totalMs: [r(pct(runs, 50)), r(pct(runs, 95))], gunzipMs: [r(pct(parts.gunzip, 50)), r(pct(parts.gunzip, 95))], snapshotApplyMs: [r(pct(parts.snapshot, 50)), r(pct(parts.snapshot, 95))], tail200ApplyMs: [r(pct(parts.tail, 50)), r(pct(parts.tail, 95))] }))
