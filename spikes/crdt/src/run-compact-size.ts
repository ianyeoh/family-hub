import { readFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { createDocument } from './factory.ts'
import { parseArgs } from './rng.ts'
import type { Library } from './shared-document.ts'

const library = parseArgs(process.argv.slice(2)).library as Library
const fixtures = new URL('../fixtures/', import.meta.url).pathname
const rows = (['list-500', 'calendar-2000'] as const).map((name) => {
  const kind = name === 'list-500' ? 'list' : 'calendar'
  const state = new Uint8Array(
    Buffer.from(readFileSync(`${fixtures}${name}-${library}.b64`, 'utf8'), 'base64'),
  )
  const doc = createDocument(library, { kind, peer: 1, state })
  const compacted = doc.compact()
  const times: number[] = []
  for (let i = 0; i < 20; i++) {
    const start = performance.now()
    const fresh = createDocument(library, { kind, peer: 9, state: compacted })
    kind === 'list' ? fresh.readListItems() : fresh.readCalendarEvents()
    times.push(performance.now() - start)
  }
  times.sort((a, b) => a - b)
  return {
    name,
    stateBytes: state.byteLength,
    compactedBytes: compacted.byteLength,
    compactedGzipBytes: gzipSync(compacted).byteLength,
    compactedLoadMedianMs: Number(((times[9] + times[10]) / 2).toFixed(2)),
  }
})
console.log(`RESULT ${JSON.stringify({ name: 'compact-size', library, rows })}`)
