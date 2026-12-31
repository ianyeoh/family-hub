import { makeInvoker } from './invoke.mjs'
const D = process.argv[2]
const invoke = makeInvoker(D, `${D}/raw-smoke.jsonl`)
const u = JSON.parse((await import('node:fs')).readFileSync('dist-log-updates.json', 'utf8'))
const adult = { role: 'adult', memberId: 'cli_9' }
for (const p of [{ mode: 'seed', index: true }, { mode: 'append', updateBase64: u.renames[0], principal: adult }, { mode: 'load' }]) {
  const e = invoke(p, p.mode)
  console.log(p.mode, e.functionError, JSON.stringify(e.body).slice(0, 400), e.duration, e.init, e.maxMem)
}
