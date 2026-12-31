import type * as Y from 'yjs'
import type { IdRange } from './ranges.ts'

interface FieldItem {
  client: number
  clock: number
  name: string
}

function fieldItems(eventMap: Y.Map<unknown>): FieldItem[] {
  const out: FieldItem[] = []
  for (const [name, item] of eventMap._map) out.push({ client: item.id.client, clock: item.id.clock, name })
  return out.sort((a, b) => a.client - b.client || a.clock - b.clock)
}

function groupContiguous(items: FieldItem[], eventId: string, owner: string): IdRange[] {
  const ranges: IdRange[] = []
  for (const item of items) {
    const last = ranges.at(-1)
    const continues = last && last.client === item.client && last.start + last.names.length === item.clock
    if (continues) last.names.push(item.name)
    else ranges.push({ client: item.client, start: item.clock, names: [item.name], eventId, owner })
  }
  return ranges
}

export function buildRanges(doc: Y.Doc): IdRange[] {
  const events = doc.getMap('events') as Y.Map<Y.Map<unknown>>
  const out: IdRange[] = []
  for (const [eventId, eventMap] of events) {
    const owner = String(eventMap.get('memberId') ?? eventMap.get('createdBy'))
    const item = events._map.get(eventId)!
    out.push({ client: item.id.client, start: item.id.clock, names: ['#map'], eventId, owner })
    out.push(...groupContiguous(fieldItems(eventMap), eventId, owner))
  }
  return out
}
