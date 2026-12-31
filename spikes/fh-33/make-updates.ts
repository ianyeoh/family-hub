import { readFileSync, writeFileSync } from 'node:fs'
import * as Y from 'yjs'

const state = Buffer.from(readFileSync('fixtures/calendar-2000-yjs.b64', 'utf8').trim(), 'base64')
const doc = new Y.Doc()
doc.clientID = 424242
Y.applyUpdate(doc, state)
const events = doc.getMap('events') as Y.Map<Y.Map<unknown>>
const ids = [...events.keys()]
const capture = (write: () => void): string => {
  let out = new Uint8Array(0)
  const listener = (update: Uint8Array) => {
    out = update
  }
  doc.on('update', listener)
  doc.transact(write)
  doc.off('update', listener)
  return Buffer.from(out).toString('base64')
}
const renames = Array.from({ length: 60 }, (_, index) =>
  capture(() => {
    const event = events.get(ids[index * 7])
    event?.set('title', `Renamed ${index}`)
    event?.set('lastChangedBy', 'spike')
    event?.set('lastChangedAt', 1_800_000_000_000 + index)
  }),
)
doc.clientID = 515151
const metaChange = capture(() => doc.getMap('meta').set('schemaVersion', 2))
writeFileSync('dist-updates.json', JSON.stringify({ eventCount: ids.length, renames, metaChange }))
console.log(JSON.stringify({ eventCount: ids.length, renameBytes: Buffer.from(renames[0], 'base64').length, metaBytes: Buffer.from(metaChange, 'base64').length }))
