import * as Y from 'yjs'
import type { MemberId } from '../domain/ids'
import type { DocumentPrincipal, OriginRange } from './document-rules'
import { buildRanges } from './origin-ranges'
import { indexLocal, isId } from './update-items'
import { resolveAll, type Resolved } from './update-resolver'

type DeleteEntries = ReturnType<typeof Y.decodeUpdate>['ds']['clients']

const NOBODY: DocumentPrincipal = { permissions: [], memberId: null, kind: 'member' }

function deletedLookup(entries: DeleteEntries): (item: Y.Item) => boolean {
  const sorted = new Map(
    [...entries].map(([client, list]) => [client, [...list].sort((a, b) => a.clock - b.clock)]),
  )
  return (item) => {
    const list = sorted.get(item.id.client) ?? []
    let low = 0
    let high = list.length - 1
    while (low <= high) {
      const mid = (low + high) >> 1
      const entry = list[mid]
      if (entry === undefined) return false
      if (item.id.clock < entry.clock) high = mid - 1
      else if (item.id.clock >= entry.clock + entry.len) low = mid + 1
      else return true
    }
    return false
  }
}

function ownersByEntity(existing: OriginRange[]): Map<string, MemberId | null> {
  const owners = new Map<string, MemberId | null>()
  for (const range of existing) {
    if (!owners.has(range.eventId)) owners.set(range.eventId, range.owner)
  }
  return owners
}

function outsideEntities(items: Y.Item[]): Y.Item[] {
  const local = indexLocal(items)
  const skipped = new Set<Y.Item>()
  const belongsToSkipped = (item: Y.Item): boolean => {
    if (typeof item.parent === 'string') return item.parent !== 'events' && item.parent !== 'items'
    const refs = [item.origin, item.rightOrigin, isId(item.parent) ? item.parent : null]
    return refs.some((ref) => {
      const target = ref ? local(ref) : undefined
      return target !== undefined && skipped.has(target)
    })
  }
  for (const item of items) if (belongsToSkipped(item)) skipped.add(item)
  return items.filter((item) => !skipped.has(item))
}

export function buildLiveRanges(state: Uint8Array, existing: OriginRange[]): OriginRange[] {
  const { structs, ds } = Y.decodeUpdate(state)
  const all = structs.filter((struct): struct is Y.Item => struct instanceof Y.Item)
  const items = outsideEntities(all).sort(
    (a, b) => a.id.client - b.id.client || a.id.clock - b.id.clock,
  )
  const resolved = resolveAll(items, indexLocal(all), new Map(), NOBODY)
  const owners = ownersByEntity(existing)
  const isDeleted = deletedLookup(ds.clients)
  const live = new Map<Y.Item, Resolved>()
  for (const item of items) {
    const value = resolved.get(item)
    if (value === undefined || isDeleted(item)) continue
    live.set(item, { ...value, owner: owners.get(value.entityId) ?? null })
  }
  return buildRanges(live)
}

export function knownClocks(state: Uint8Array): Map<number, number> {
  return Y.decodeStateVector(Y.encodeStateVectorFromUpdate(state))
}
