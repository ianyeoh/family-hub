import * as Y from 'yjs'
import { Rejected } from './document-rejection'
import { idKey, type DeleteRange, type IdRange } from './document-rules'

const MAX_ITEM_LENGTH = 10_000

type DecodedUpdate = ReturnType<typeof Y.decodeUpdate>
export type LocalIndex = (ref: IdRange) => Y.Item | undefined

export function isId(value: unknown): value is IdRange {
  return (
    typeof value === 'object' &&
    value !== null &&
    'client' in value &&
    'clock' in value &&
    typeof value.client === 'number' &&
    typeof value.clock === 'number'
  )
}

export function decode(update: Uint8Array): DecodedUpdate {
  try {
    return Y.decodeUpdate(update)
  } catch {
    throw new Rejected('invalid_document')
  }
}

export function localItems(structs: DecodedUpdate['structs']): Y.Item[] {
  return structs.map((struct) => {
    if (!(struct instanceof Y.Item) || struct.length < 1 || struct.length > MAX_ITEM_LENGTH)
      throw new Rejected('invalid_document')
    return struct
  })
}

function groupByClient(items: Y.Item[]): Map<number, Y.Item[]> {
  const byClient = new Map<number, Y.Item[]>()
  for (const item of items) {
    const list = byClient.get(item.id.client)
    if (list) list.push(item)
    else byClient.set(item.id.client, [item])
  }
  for (const list of byClient.values()) list.sort((a, b) => a.id.clock - b.id.clock)
  return byClient
}

function findCovering(list: Y.Item[], clock: number): Y.Item | undefined {
  let low = 0
  let high = list.length - 1
  while (low <= high) {
    const mid = (low + high) >> 1
    const item = list[mid]
    if (!item) return undefined
    if (clock < item.id.clock) high = mid - 1
    else if (clock >= item.id.clock + item.length) low = mid + 1
    else return item
  }
  return undefined
}

export function indexLocal(items: Y.Item[]): LocalIndex {
  const byClient = groupByClient(items)
  return (ref) => findCovering(byClient.get(ref.client) ?? [], ref.clock)
}

export function externalIds(items: Y.Item[], local: LocalIndex): IdRange[] {
  const wanted = new Map<string, IdRange>()
  for (const item of items) {
    const refs = [item.origin, item.rightOrigin, isId(item.parent) ? item.parent : null]
    for (const ref of refs) {
      if (ref && !local(ref)) {
        wanted.set(idKey(ref.client, ref.clock), { client: ref.client, clock: ref.clock })
      }
    }
  }
  return [...wanted.values()]
}

export function deleteRanges(ds: DecodedUpdate['ds']): DeleteRange[] {
  return [...ds.clients.entries()].flatMap(([client, entries]) =>
    entries.map((entry) => ({ client, clock: entry.clock, length: entry.len })),
  )
}
