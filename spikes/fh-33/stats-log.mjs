import { readFileSync } from 'node:fs'

const s = JSON.parse(readFileSync(process.argv[2], 'utf8'))
const pct = (v, p) => [...v].sort((a, b) => a - b)[Math.min(v.length - 1, Math.ceil((p / 100) * v.length) - 1)]
const r = (x) => Math.round(x * 100) / 100
const row = (v) => ({ n: v.length, p50: r(pct(v, 50)), p95: r(pct(v, 95)), max: r(Math.max(...v)) })
const col = (runs, f) => row(runs.map(f))
const body = (k) => (e) => e.body[k]
const out = {
  label: s.label,
  coldInitPlusDuration: col(s.cold, (e) => e.init + e.duration),
  coldInit: col(s.cold, (e) => e.init),
  coldDuration: col(s.cold, (e) => e.duration),
  coldAcceptedAll: s.cold.every((e) => e.body.accepted),
  coldPhases: { readValidateMs: col(s.cold, body('readValidateMs')), writeMs: col(s.cold, body('writeMs')), totalMs: col(s.cold, body('totalMs')) },
  warmDuration: col(s.warm, (e) => e.duration),
  warmAcceptedAll: s.warm.every((e) => e.body.accepted),
  warmPhases: { readValidateMs: col(s.warm, body('readValidateMs')), validateMs: col(s.warm, body('validateMs')), writeMs: col(s.warm, body('writeMs')), totalMs: col(s.warm, body('totalMs')) },
  warmMaxMemMB: Math.max(...s.warm.map((e) => e.maxMem)),
  attemptsAbove1: [...s.cold, ...s.warm].filter((e) => e.body.attempt > 1).length,
  rules: s.rules.map((e) => ({ name: e.name, expected: e.expected, got: e.body.accepted ? 'ok' : e.body.reason, pass: (e.body.accepted ? 'ok' : e.body.reason) === e.expected })),
  loadWarm: Object.fromEntries(['snapshotReadMs', 'gunzipMs', 'tailReadMs', 'applyMs', 'totalMs'].map((k) => [k, col(s.load, body(k))])),
  loadWarmDuration: col(s.load, (e) => e.duration),
  loadCold: { initPlusDuration: col(s.loadCold, (e) => e.init + e.duration), totalMs: col(s.loadCold, body('totalMs')) },
  loadShape: { snapshotChunks: s.load[0].body.snapshotChunks, zippedBytes: s.load[0].body.snapshotZippedBytes, rawBytes: s.load[0].body.snapshotRawBytes, events: s.load[0].body.events },
  compact: {
    compactMs: col(s.compact, body('compactMs')),
    loadMs: col(s.compact, body('loadMs')),
    encodeMs: col(s.compact, body('encodeMs')),
    writeMs: col(s.compact, body('writeMs')),
    duration: col(s.compact, (e) => e.duration),
    maxMemMB: Math.max(...s.compact.map((e) => e.maxMem)),
    eligible: s.compact.every((e) => e.body.eligible),
    stateBytes: s.compact[0].body.stateBytes,
    snapshotChunks: s.compact[0].body.snapshotChunks,
    largestItemBytes: s.compact[0].body.largestItemBytes,
  },
  functionErrors: [...s.cold, ...s.warm, ...s.load, ...s.loadCold, ...s.compact].filter((e) => e.functionError).length,
  parallelSeqs: s.parallel.map((p) => (p.accepted ? p.seq : p.reason)).sort(),
  parallelAttempts: s.parallel.map((p) => p.attempt),
}
console.log(JSON.stringify(out, null, 1))
