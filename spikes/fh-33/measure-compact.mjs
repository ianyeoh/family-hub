import { writeFileSync } from 'node:fs'
import { aws, FN, makeInvoker } from './invoke.mjs'

const [label, memory, D] = process.argv.slice(2)
const raw = `${D}/raw-${label}.jsonl`
writeFileSync(raw, '')
const invoke = makeInvoker(D, raw)
aws('lambda', 'update-function-configuration', '--function-name', FN, '--memory-size', memory, '--output', 'json')
aws('lambda', 'wait', 'function-updated-v2', '--function-name', FN)
const out = { label, compact: [], load: [] }
for (let i = 0; i < 10; i++) {
  invoke({ mode: 'seed', index: false }, 'reset')
  out.compact.push(invoke({ mode: 'compact' }, 'compact'))
}
invoke({ mode: 'seed', index: false }, 'reset')
for (let i = 0; i < 10; i++) out.load.push(invoke({ mode: 'load' }, 'load'))
writeFileSync(`${D}/summary-${label}.json`, JSON.stringify(out))
console.log('done')
