import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync, appendFileSync } from 'node:fs'

const [label, outDir] = process.argv.slice(2)
const FN = 'family-hub-dev-spike33-append'
const updates = JSON.parse(readFileSync('dist-updates.json', 'utf8'))
const raw = `${outDir}/raw-${label}.jsonl`
writeFileSync(raw, '')
const aws = (...args) => execFileSync('aws', args, { encoding: 'utf8', maxBuffer: 1 << 26 })

function invoke(payload) {
  writeFileSync(`${outDir}/payload.json`, JSON.stringify(payload))
  const meta = JSON.parse(
    aws('lambda', 'invoke', '--function-name', FN, '--cli-binary-format', 'raw-in-base64-out', '--payload', `file://${outDir}/payload.json`, '--log-type', 'Tail', `${outDir}/response.json`, '--output', 'json'),
  )
  const log = Buffer.from(meta.LogResult, 'base64').toString()
  const report = log.split('\n').find((line) => line.startsWith('REPORT')) ?? ''
  const num = (name) => Number((report.match(new RegExp(`${name}: ([0-9.]+)`)) ?? [])[1] ?? NaN)
  const body = JSON.parse(readFileSync(`${outDir}/response.json`, 'utf8'))
  const entry = { payloadMode: payload.mode, kind: payload.kind, body, duration: num('Duration'), init: num('Init Duration'), maxMem: num('Max Memory Used'), report, functionError: meta.FunctionError ?? null }
  appendFileSync(raw, JSON.stringify(entry) + '\n')
  return entry
}

const appendPayload = (i) => ({ mode: 'append', kind: 'rename', updateBase64: updates.renames[i % updates.renames.length] })
const result = { label, cold: [], warm: [], ruleMeta: [], ruleValid: [], compact: [] }

for (let i = 0; i < 20; i++) {
  aws('lambda', 'update-function-configuration', '--function-name', FN, '--environment', `Variables={FORCE_COLD=${label}-${i}}`, '--output', 'json')
  aws('lambda', 'wait', 'function-updated-v2', '--function-name', FN)
  result.cold.push(invoke(appendPayload(i)))
}
for (let i = 0; i < 50; i++) result.warm.push(invoke(appendPayload(i)))
if (process.env.SKIP_RULES !== '1') {
  for (let i = 0; i < 10; i++) result.ruleMeta.push(invoke({ mode: 'append', kind: 'meta', updateBase64: updates.metaChange }))
  for (let i = 0; i < 10; i++) result.ruleValid.push(invoke(appendPayload(i)))
  for (let i = 0; i < 10; i++) result.compact.push(invoke({ mode: 'compact' }))
}
writeFileSync(`${outDir}/summary-${label}.json`, JSON.stringify(result))
console.log('done', label)
