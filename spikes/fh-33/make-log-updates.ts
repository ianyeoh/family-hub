import { readFileSync, writeFileSync } from 'node:fs'
import * as Y from 'yjs'

const state = Buffer.from(readFileSync('fixtures/calendar-2000-yjs.b64', 'utf8').trim(), 'base64')
const base = new Y.Doc()
Y.applyUpdate(base, state)
const ids = [...base.getMap('events').keys()]

function edit(clientID: number, write: (events: Y.Map<Y.Map<unknown>>, doc: Y.Doc) => void): string {
  const doc = new Y.Doc()
  Y.applyUpdate(doc, state)
  doc.clientID = clientID
  let out = new Uint8Array(0)
  doc.on('update', (update: Uint8Array) => (out = update))
  doc.transact(() => write(doc.getMap('events') as Y.Map<Y.Map<unknown>>, doc))
  return Buffer.from(out).toString('base64')
}

const rename = (clientID: number, index: number) =>
  edit(clientID, (events) => {
    const event = events.get(ids[(index * 7 + 3) % ids.length])!
    event.set('title', `Renamed ${clientID}`)
    event.set('lastChangedBy', 'cli_1')
    event.set('lastChangedAt', 1_800_000_000_000 + clientID)
  })

const tail = Array.from({ length: 200 }, (_, i) => rename(1000 + i, i))
const renames = Array.from({ length: 60 }, (_, i) => rename(5000 + i, i + 200))
const adult = { role: 'adult', memberId: 'cli_9' }
const owner = { role: 'child', memberId: 'cli_1' }
const stranger = { role: 'child', memberId: 'cli_2' }
const newEvent = (clientID: number, createdBy: string) =>
  edit(clientID, (events) => {
    const m = new Y.Map<unknown>()
    events.set(`enew${clientID}`, m)
    m.set('title', 't')
    m.set('createdBy', createdBy)
  })
const cases = [
  { name: 'adult renames', updateBase64: rename(6001, 300), principal: adult, expected: 'ok' },
  { name: 'child edits own event', updateBase64: rename(6002, 301), principal: owner, expected: 'ok' },
  { name: 'child edits other event', updateBase64: rename(6003, 302), principal: stranger, expected: 'NOT_OWNER' },
  { name: 'adult edits createdBy', updateBase64: edit(6004, (e) => e.get(ids[5])!.set('createdBy', 'evil')), principal: adult, expected: 'PROTECTED_FIELD' },
  { name: 'adult deletes a field', updateBase64: edit(6005, (e) => e.get(ids[5])!.delete('notes')), principal: adult, expected: 'DELETE_NOT_ALLOWED' },
  { name: 'adult deletes an event', updateBase64: edit(6006, (e) => e.delete(ids[5])), principal: adult, expected: 'DELETE_NOT_ALLOWED' },
  { name: 'write to unknown root', updateBase64: edit(6007, (_e, d) => d.getMap('secrets').set('k', 1)), principal: adult, expected: 'ROOT_NOT_ALLOWED' },
  { name: 'write to meta root', updateBase64: edit(6008, (_e, d) => d.getMap('meta').set('schemaVersion', 2)), principal: adult, expected: 'ROOT_NOT_ALLOWED' },
  { name: 'guest writes', updateBase64: rename(6009, 303), principal: { role: 'guest', memberId: 'g' }, expected: 'GUEST_WRITE' },
  { name: 'oversize update', updateBase64: Buffer.alloc(262_145).toString('base64'), principal: adult, expected: 'DOCUMENT_TOO_LARGE' },
  { name: 'new event by child for self', updateBase64: newEvent(6010, 'cli_1'), principal: owner, expected: 'ok' },
  { name: 'new event by child for someone else', updateBase64: newEvent(6011, 'cli_3'), principal: owner, expected: 'NOT_OWNER' },
]
writeFileSync('tail-updates.json', JSON.stringify(tail))
writeFileSync('dist-log-updates.json', JSON.stringify({ renames, cases }))
console.log(JSON.stringify({ tail: tail.length, renames: renames.length, cases: cases.length }))
