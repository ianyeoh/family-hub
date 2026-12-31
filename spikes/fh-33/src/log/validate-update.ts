import * as Y from 'yjs'
import { ALLOWED_ROOTS, IMMUTABLE_FIELDS, MAX_UPDATE_BYTES } from './config.ts'
import { covers, fieldAt, type IdRange, type RangeLookup } from './ranges.ts'

export interface Principal {
  role: 'adult' | 'child' | 'guest' | 'device'
  memberId: string
}

export type Verdict =
  | { accepted: true; newRanges: IdRange[] }
  | { accepted: false; reason: string }

interface DecodedItem {
  id: { client: number; clock: number }
  length: number
  origin: { client: number; clock: number } | null
  parent: unknown
  parentSub: string | null
  content: { constructor: { name: string }; arr?: unknown[] }
}

const reject = (reason: string): Verdict => ({ accepted: false, reason })

function isItem(struct: unknown): struct is DecodedItem {
  return typeof struct === 'object' && struct !== null && 'content' in struct && 'id' in struct
}

function deletesCoveredByOrigins(items: DecodedItem[], ds: Y.DeleteSet): boolean {
  const origins = new Set(items.filter((i) => i.origin).map((i) => `${i.origin!.client}:${i.origin!.clock}`))
  for (const [client, ranges] of ds.clients) {
    for (const range of ranges) {
      for (let clock = range.clock; clock < range.clock + range.len; clock++) {
        if (!origins.has(`${client}:${clock}`)) return false
      }
    }
  }
  return true
}

async function checkOverwrite(item: DecodedItem, principal: Principal, lookup: RangeLookup): Promise<IdRange | string> {
  const range = await lookup(item.origin!.client, item.origin!.clock)
  if (!range || !covers(range, item.origin!.clock)) return 'UNKNOWN_ORIGIN'
  const field = fieldAt(range, item.origin!.clock)!
  if (range.eventId === '#meta' || IMMUTABLE_FIELDS.has(field)) return 'PROTECTED_FIELD'
  if (principal.role === 'child' && range.owner !== principal.memberId) return 'NOT_OWNER'
  return { client: item.id.client, start: item.id.clock, names: [field], eventId: range.eventId, owner: range.owner }
}

function checkCreation(item: DecodedItem, principal: Principal): IdRange | string {
  const root = typeof item.parent === 'string' ? item.parent : undefined
  if (root && !ALLOWED_ROOTS.has(root)) return 'ROOT_NOT_ALLOWED'
  const name = item.parentSub ?? '#unnamed'
  const value = item.content.arr?.[0]
  const owner = name === 'createdBy' && typeof value === 'string' ? value : principal.memberId
  if (principal.role === 'child' && name === 'createdBy' && value !== principal.memberId) return 'NOT_OWNER'
  return { client: item.id.client, start: item.id.clock, names: [name], eventId: root ? item.parentSub! : '#new', owner }
}

export async function validateUpdate(input: { update: Uint8Array; principal: Principal; lookup: RangeLookup }): Promise<Verdict> {
  const { update, principal, lookup } = input
  if (update.byteLength > MAX_UPDATE_BYTES) return reject('DOCUMENT_TOO_LARGE')
  if (principal.role === 'guest') return reject('GUEST_WRITE')
  const decoded = Y.decodeUpdate(update)
  const items = decoded.structs.filter(isItem)
  if (!deletesCoveredByOrigins(items, decoded.ds)) return reject('DELETE_NOT_ALLOWED')
  const cache = new Map<string, Promise<IdRange | undefined>>()
  const cached: RangeLookup = (client, clock) => {
    const key = `${client}:${clock}`
    if (!cache.has(key)) cache.set(key, lookup(client, clock))
    return cache.get(key)!
  }
  await Promise.all(items.filter((i) => i.origin).map((i) => cached(i.origin!.client, i.origin!.clock)))
  const newRanges: IdRange[] = []
  for (const item of items) {
    const outcome = item.origin ? await checkOverwrite(item, principal, cached) : checkCreation(item, principal)
    if (typeof outcome === 'string') return reject(outcome)
    newRanges.push(outcome)
  }
  return { accepted: true, newRanges }
}
