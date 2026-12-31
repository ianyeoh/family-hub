import { execFile } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { promisify } from 'node:util'
import { aws, FN, makeInvoker } from './invoke.mjs'

const [label, D] = process.argv.slice(2)
const raw = `${D}/raw-${label}.jsonl`
writeFileSync(raw, '')
const invoke = makeInvoker(D, raw)
const u = JSON.parse(readFileSync('dist-log-updates.json', 'utf8'))
const adult = { role: 'adult', memberId: 'cli_9' }
const appendPayload = (i) => ({ mode: 'append', updateBase64: u.renames[i % u.renames.length], principal: adult })
const out = { label, cold: [], warm: [], rules: [], load: [], loadCold: [], compact: [], parallel: [] }
const reset = () => invoke({ mode: 'seed', index: false }, 'reset')
const goCold = (i) => {
  aws('lambda', 'update-function-configuration', '--function-name', FN, '--environment', `Variables={TABLE_NAME=family-hub-dev-spike33b-docs,FORCE_COLD=${label}-${i}}`, '--output', 'json')
  aws('lambda', 'wait', 'function-updated-v2', '--function-name', FN)
}

reset()
for (let i = 0; i < 20; i++) { goCold(i); out.cold.push(invoke(appendPayload(i), 'cold-append')) }
for (let i = 0; i < 50; i++) out.warm.push(invoke(appendPayload(i + 20), 'warm-append'))
for (const c of u.cases) out.rules.push({ name: c.name, expected: c.expected, ...invoke({ mode: 'append', updateBase64: c.updateBase64, principal: c.principal }, 'rule') })
reset()
for (let i = 0; i < 5; i++) { goCold(100 + i); out.loadCold.push(invoke({ mode: 'load' }, 'cold-load')) }
for (let i = 0; i < 10; i++) out.load.push(invoke({ mode: 'load' }, 'warm-load'))
for (let i = 0; i < 10; i++) { reset(); out.compact.push(invoke({ mode: 'compact' }, 'compact')) }
reset()
const run = promisify(execFile)
const jobs = Array.from({ length: 5 }, async (_, i) => {
  writeFileSync(`${D}/par${i}.json`, JSON.stringify(appendPayload(i + 70)))
  await run('aws', ['lambda', 'invoke', '--function-name', FN, '--cli-binary-format', 'raw-in-base64-out', '--payload', `file://${D}/par${i}.json`, `${D}/par${i}.out`], {})
  return JSON.parse(readFileSync(`${D}/par${i}.out`, 'utf8'))
})
out.parallel = await Promise.all(jobs)
writeFileSync(`${D}/summary-${label}.json`, JSON.stringify(out))
console.log('done')
