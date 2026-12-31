import { readFileSync } from 'node:fs'
import * as Y from 'yjs'
import type { IdRange } from './ranges.ts'
import { validateUpdate, type Principal } from './validate-update.ts'
import { buildRanges } from './build-ranges.ts'

const state = Buffer.from(readFileSync('fixtures/calendar-2000-yjs.b64', 'utf8').trim(), 'base64')
const base = new Y.Doc()
Y.applyUpdate(base, state)
const ranges = buildRanges(base)
const sorted = new Map<number, IdRange[]>()
for (const r of ranges) sorted.set(r.client, [...(sorted.get(r.client) ?? []), r].sort((a, b) => a.start - b.start))
const lookup = async (client: number, clock: number) => (sorted.get(client) ?? []).filter((r) => r.start <= clock).at(-1)

function edit(clientID: number, write: (events: Y.Map<Y.Map<unknown>>, doc: Y.Doc) => void): Uint8Array {
  const doc = new Y.Doc()
  Y.applyUpdate(doc, state)
  doc.clientID = clientID
  let out = new Uint8Array(0)
  doc.on('update', (u: Uint8Array) => (out = u))
  doc.transact(() => write(doc.getMap('events') as Y.Map<Y.Map<unknown>>, doc))
  return out
}

const adult: Principal = { role: 'adult', memberId: 'cli_9' }
const owner: Principal = { role: 'child', memberId: 'cli_1' }
const stranger: Principal = { role: 'child', memberId: 'cli_2' }
const cases: [string, Uint8Array, Principal, string][] = [
  ['adult renames', edit(11, (e) => e.get('e5')!.set('title', 'x')), adult, 'ok'],
  ['child edits own event', edit(12, (e) => e.get('e5')!.set('title', 'x')), owner, 'ok'],
  ['child edits other event', edit(13, (e) => e.get('e5')!.set('title', 'x')), stranger, 'NOT_OWNER'],
  ['adult edits createdBy', edit(14, (e) => e.get('e5')!.set('createdBy', 'evil')), adult, 'PROTECTED_FIELD'],
  ['adult deletes a field', edit(15, (e) => e.get('e5')!.delete('notes')), adult, 'DELETE_NOT_ALLOWED'],
  ['adult deletes an event', edit(16, (e) => e.delete('e5')), adult, 'DELETE_NOT_ALLOWED'],
  ['write to unknown root', edit(17, (_e, d) => d.getMap('secrets').set('k', 1)), adult, 'ROOT_NOT_ALLOWED'],
  ['write to meta root', edit(18, (_e, d) => d.getMap('meta').set('schemaVersion', 2)), adult, 'ROOT_NOT_ALLOWED'],
  ['guest writes', edit(19, (e) => e.get('e5')!.set('title', 'x')), { role: 'guest', memberId: 'g' }, 'GUEST_WRITE'],
  ['oversize update', new Uint8Array(262_145), adult, 'DOCUMENT_TOO_LARGE'],
  ['new event by child for self', edit(20, (e) => { const m = new Y.Map<unknown>(); e.set('enew', m); m.set('title', 't'); m.set('createdBy', 'cli_1') }), owner, 'ok'],
  ['new event by child for someone else', edit(21, (e) => { const m = new Y.Map<unknown>(); e.set('enew2', m); m.set('createdBy', 'cli_3') }), owner, 'NOT_OWNER'],
]
let pass = 0
for (const [name, update, principal, expected] of cases) {
  const verdict = await validateUpdate({ update, principal, lookup })
  const got = verdict.accepted ? 'ok' : verdict.reason
  if (got === expected) pass++
  console.log(got === expected ? 'PASS' : 'FAIL', name, '->', got)
}
console.log(`${pass}/${cases.length}`)
