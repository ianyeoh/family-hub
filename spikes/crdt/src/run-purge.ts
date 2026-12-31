import { createDocument } from './factory.ts'
import { randomListChange } from './random-change.ts'
import { LogicalClock, parseArgs, Rng } from './rng.ts'
import type { Library } from './shared-document.ts'

const args = parseArgs(process.argv.slice(2))
const library = args.library as Library
const baseSeed = Number(args.seed ?? 1)
const canary = Buffer.from('CANARY-7f3a91')
console.log(`library ${library} seed ${baseSeed}`)

const contains = (bytes: Uint8Array) => Buffer.from(bytes).indexOf(canary) !== -1
const runs: { run: number; seed: number; beforeCompaction: number; afterCompaction: number }[] = []

for (let run = 0; run < 10; run++) {
  const seed = baseSeed + run
  const rng = new Rng(seed)
  const clock = new LogicalClock()
  const ctx = {
    clientId: 'cli_1',
    stamp: () => clock.now(),
    nextId: (() => {
      let n = 0
      return () => `i${++n}`
    })(),
  }
  const doc = createDocument(library, { kind: 'list', peer: 1 })
  const stamp = () => ({ by: 'cli_1', at: clock.now() })
  doc.applyLocalChange({
    ...stamp(),
    kind: 'item.add',
    itemId: 'canary',
    title: 'CANARY-7f3a91',
    order: 'a0',
  })
  for (let i = 0; i < 200; i++) {
    const change = randomListChange(rng, doc, ctx, ['add', 'rename', 'tick', 'move'])
    if ('itemId' in change && change.itemId === 'canary') continue
    doc.applyLocalChange(change)
  }
  doc.applyLocalChange({ ...stamp(), kind: 'item.delete', itemId: 'canary' })
  doc.applyLocalChange({ ...stamp(), kind: 'item.purge', itemId: 'canary' })
  const inList = doc.readListItems().some((item) => item.id === 'canary')
  runs.push({
    run: run + 1,
    seed,
    beforeCompaction: contains(doc.encodeState()) ? 1 : 0,
    afterCompaction: contains(doc.compact()) || inList ? 1 : 0,
  })
}

const matches = runs.reduce((sum, entry) => sum + entry.afterCompaction, 0)
console.log(
  `RESULT ${JSON.stringify({ name: 'purge', library, runs, runsWithMatchAfterCompaction: matches, runsWithMatchBeforeCompaction: runs.reduce((sum, entry) => sum + entry.beforeCompaction, 0), ok: matches === 0 })}`,
)
process.exit(matches === 0 ? 0 : 1)
