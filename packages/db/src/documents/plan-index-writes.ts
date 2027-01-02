import type { OriginRange } from '@family-hub/core'
import { originRangeKey } from '../keys/origin-range-key'
import type { Item } from '../mappers/item-fields'
import { findContainer, indexStoredRanges } from './range-container'

export type StoredIndex = Map<string, { item: Item; range: OriginRange }>

export interface IndexWritePlan {
  toWrite: OriginRange[]
  keptKeys: Set<string>
}

function isSame(left: OriginRange, right: OriginRange): boolean {
  return (
    left.client === right.client &&
    left.clock === right.clock &&
    left.length === right.length &&
    left.eventId === right.eventId &&
    left.owner === right.owner &&
    left.fields.length === right.fields.length &&
    left.fields.every((field, index) => field === right.fields[index])
  )
}

function withoutShrinking(live: OriginRange, stored: OriginRange | undefined): OriginRange {
  return stored !== undefined && live.length < stored.length ? stored : live
}

export function planIndexWrites(
  target: { householdId: string; docId: string },
  current: StoredIndex,
  live: OriginRange[],
): IndexWritePlan {
  const index = indexStoredRanges(
    [...current.entries()].map(([key, { range }]) => ({ key, range })),
  )
  const keptKeys = new Set<string>()
  const toWrite = new Map<string, OriginRange>()
  for (const range of live) {
    const ownKey = originRangeKey(target.householdId, target.docId, range.client, range.clock).sk
    const container = findContainer(index, range)
    const key = container?.key ?? ownKey
    keptKeys.add(key)
    const found = current.get(key)
    const wanted = container?.range ?? withoutShrinking(range, found?.range)
    if (!found || found.item['ttl'] !== undefined || !isSame(found.range, wanted)) {
      toWrite.set(key, wanted)
    }
  }
  return { toWrite: [...toWrite.values()], keptKeys }
}
