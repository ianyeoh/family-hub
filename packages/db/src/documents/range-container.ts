import type { OriginRange } from '@family-hub/core'

export interface StoredRange {
  key: string
  range: OriginRange
}

export type StoredRangeIndex = Map<number, StoredRange[]>

export function indexStoredRanges(stored: StoredRange[]): StoredRangeIndex {
  const byClient: StoredRangeIndex = new Map()
  for (const entry of stored) {
    const list = byClient.get(entry.range.client) ?? []
    list.push(entry)
    byClient.set(entry.range.client, list)
  }
  for (const list of byClient.values()) list.sort((a, b) => a.range.clock - b.range.clock)
  return byClient
}

function lastStartingAtOrBefore(list: StoredRange[], clock: number): number {
  let low = 0
  let high = list.length - 1
  let found = -1
  while (low <= high) {
    const mid = (low + high) >> 1
    if ((list[mid]?.range.clock ?? Infinity) <= clock) {
      found = mid
      low = mid + 1
    } else high = mid - 1
  }
  return found
}

export function findContainer(index: StoredRangeIndex, live: OriginRange): StoredRange | null {
  const list = index.get(live.client) ?? []
  const at = lastStartingAtOrBefore(list, live.clock)
  const candidate = list[at]
  if (candidate === undefined) return null
  const liveEnd = live.clock + live.length
  const endsAfter = candidate.range.clock + candidate.range.length >= liveEnd
  const next = list[at + 1]
  const isShadowed = next !== undefined && next.range.clock < liveEnd
  return endsAfter && !isShadowed && candidate.range.eventId === live.eventId ? candidate : null
}
