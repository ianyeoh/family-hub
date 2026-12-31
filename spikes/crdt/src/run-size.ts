import { mkdirSync, readdirSync, rmSync, statSync, writeFileSync, readFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { build } from 'esbuild'
import { generateKeyBetween } from 'fractional-indexing'
import { createDocument } from './factory.ts'
import type { CompactableDocument } from './factory.ts'
import { eventMix, isoDay, randomListChange, randomTitle } from './random-change.ts'
import { LogicalClock, parseArgs, Rng } from './rng.ts'
import type { DocumentChange, Library } from './shared-document.ts'

const args = parseArgs(process.argv.slice(2))
const library = args.library as Library
const seed = Number(args.seed ?? 1)
const fixtureDir = new URL('../fixtures/', import.meta.url).pathname
const scratch = process.env.KIROCREW_SCRATCH ?? '/tmp'
console.log(`library ${library} seed ${seed}`)

const clock = new LogicalClock()
const rng = new Rng(seed)
const ctx = {
  clientId: 'cli_1',
  stamp: () => clock.now(),
  nextId: (() => {
    let n = 0
    return () => `i${++n}`
  })(),
}

function listDocument(): CompactableDocument {
  const doc = createDocument(library, { kind: 'list', peer: 1 })
  let previous: string | null = null
  for (let i = 0; i < 500; i++) {
    const order = generateKeyBetween(previous, null)
    previous = order
    doc.applyLocalChange({
      by: ctx.clientId,
      at: ctx.stamp(),
      kind: 'item.add',
      itemId: ctx.nextId(),
      title: randomTitle(rng),
      order,
    })
  }
  const mix = ['rename', 'tick', 'untick', 'move']
  for (let i = 0; i < 20000; i++) doc.applyLocalChange(randomListChange(rng, doc, ctx, mix))
  return doc
}

function calendarDocument(): CompactableDocument {
  const doc = createDocument(library, { kind: 'calendar', peer: 1 })
  const ids: string[] = []
  for (let i = 0; i < 2000; i++) {
    const eventId = `e${i}`
    ids.push(eventId)
    const day = i % 365
    doc.applyLocalChange({
      by: ctx.clientId,
      at: ctx.stamp(),
      kind: 'event.add',
      eventId,
      event: {
        title: randomTitle(rng),
        startUtc: isoDay(day, 0, 9),
        endUtc: isoDay(day, 0, 10),
        rrule: i % 3 === 0 ? 'FREQ=WEEKLY' : '',
      },
    })
  }
  for (let i = 0; i < 5000; i++) {
    const eventId = rng.pick(ids)
    const stamp = { by: ctx.clientId, at: ctx.stamp() }
    const kind = rng.pick(eventMix.filter((entry) => entry !== 'add' && entry !== 'delete'))
    const change: DocumentChange =
      kind === 'exdate'
        ? { ...stamp, kind: 'event.addExdate', eventId, key: isoDay(rng.int(120), 0, 9) }
        : kind === 'override'
          ? {
              ...stamp,
              kind: 'event.setOverride',
              eventId,
              key: isoDay(rng.int(120), 0, 9),
              fields: { startUtc: isoDay(rng.int(120), 0, 10) },
            }
          : {
              ...stamp,
              kind: 'event.setField',
              eventId,
              field: kind === 'time' ? 'startUtc' : kind === 'rrule' ? 'rrule' : (kind as 'title'),
              value:
                kind === 'time'
                  ? isoDay(rng.int(300), 0, 9)
                  : kind === 'rrule'
                    ? 'FREQ=DAILY'
                    : randomTitle(rng),
            }
    doc.applyLocalChange(change)
  }
  return doc
}

function measure(name: 'list' | 'calendar', doc: CompactableDocument) {
  const state = doc.encodeState()
  const kind = name
  const times: number[] = []
  let count = 0
  for (let i = 0; i < 20; i++) {
    const start = performance.now()
    const fresh = createDocument(library, { kind, peer: 9, state })
    count = (kind === 'list' ? fresh.readListItems() : fresh.readCalendarEvents()).length
    times.push(performance.now() - start)
  }
  times.sort((a, b) => a - b)
  const median = (times[9] + times[10]) / 2
  const p95 = times[Math.ceil(0.95 * times.length) - 1]
  const file = name === 'list' ? `list-500-${library}.b64` : `calendar-2000-${library}.b64`
  writeFileSync(fixtureDir + file, Buffer.from(state).toString('base64'))
  return {
    name,
    records: count,
    stateBytes: state.byteLength,
    gzipBytes: gzipSync(state).byteLength,
    loadMedianMs: Number(median.toFixed(2)),
    loadP95Ms: Number(p95.toFixed(2)),
    fixture: file,
  }
}

async function bundle() {
  const dir = `${scratch}/bundle-${library}`
  rmSync(dir, { recursive: true, force: true })
  mkdirSync(dir, { recursive: true })
  await build({
    entryPoints: [new URL(`./bundle-${library}.ts`, import.meta.url).pathname],
    bundle: true,
    minify: true,
    format: 'esm',
    platform: 'browser',
    loader: { '.wasm': 'file' },
    alias: library === 'loro' ? { 'loro-crdt': 'loro-crdt/bundler' } : {},
    outdir: dir,
    logLevel: 'error',
  })
  const files = readdirSync(dir)
  const js = files.find((file) => file.endsWith('.js'))!
  const wasm = files.find((file) => file.endsWith('.wasm'))
  const jsBytes = readFileSync(`${dir}/${js}`)
  return {
    jsRawBytes: jsBytes.byteLength,
    jsGzipBytes: gzipSync(jsBytes).byteLength,
    wasmBytes: wasm ? statSync(`${dir}/${wasm}`).size : 0,
    wasmGzipBytes: wasm ? gzipSync(readFileSync(`${dir}/${wasm}`)).byteLength : 0,
  }
}

const started = performance.now()
const list = measure('list', listDocument())
console.log(`list built in ${Math.round(performance.now() - started)} ms`)
const calendar = measure('calendar', calendarDocument())
const bundleSizes = await bundle()
console.log(
  `RESULT ${JSON.stringify({ name: 'size', library, seed, list, calendar, bundle: bundleSizes })}`,
)
