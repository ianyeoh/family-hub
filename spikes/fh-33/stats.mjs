import { readFileSync } from 'node:fs'

const [file] = process.argv.slice(2)
const s = JSON.parse(readFileSync(file, 'utf8'))
const pct = (values, p) => {
  const sorted = [...values].sort((a, b) => a - b)
  return sorted[Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)]
}
const row = (values) => ({ n: values.length, p50: pct(values, 50), p95: pct(values, 95), max: Math.max(...values) })
const r = (x) => Math.round(x * 100) / 100
const fmt = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, r(v)]))
const phases = (runs) => Object.fromEntries(['decodeMs', 'loadMs', 'applyMs', 'ruleCheckMs', 'encodeMs'].map((k) => [k, fmt(row(runs.map((e) => e.body[k])))]))
const out = {
  label: s.label,
  coldInitPlusDuration: fmt(row(s.cold.map((e) => e.init + e.duration))),
  coldInit: fmt(row(s.cold.map((e) => e.init))),
  coldDuration: fmt(row(s.cold.map((e) => e.duration))),
  coldPhases: phases(s.cold),
  warmDuration: fmt(row(s.warm.map((e) => e.duration))),
  warmPhases: phases(s.warm),
  warmMaxMem: Math.max(...s.warm.map((e) => e.maxMem)),
  encodedBytes: s.warm[0].body.encodedBytes,
  warmWithInit: s.warm.filter((e) => Number.isFinite(e.init)).length,
  functionErrors: [...s.cold, ...s.warm, ...s.ruleMeta, ...s.ruleValid, ...s.compact].filter((e) => e.functionError).length,
}
if (s.ruleMeta.length) {
  out.ruleMetaCorrect = s.ruleMeta.filter((e) => e.body.accepted === false && e.body.reason === 'META_KEY_CHANGED').length
  out.ruleValidCorrect = s.ruleValid.filter((e) => e.body.accepted === true).length
  out.compactMs = fmt(row(s.compact.map((e) => e.body.compactMs)))
  out.compactDuration = fmt(row(s.compact.map((e) => e.duration)))
  out.compactMaxMemMB = Math.max(...s.compact.map((e) => e.maxMem))
  out.compactBytes = [s.compact[0].body.beforeBytes, s.compact[0].body.afterBytes]
}
console.log(JSON.stringify(out, null, 1))
