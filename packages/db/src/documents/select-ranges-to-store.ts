import { AppError, type OriginRange } from '@family-hub/core'
import type { DbContext } from '../client/db-context'
import { lookupOriginRanges } from './lookup-origin-ranges'

function isSameRange(left: OriginRange, right: OriginRange): boolean {
  return (
    left.client === right.client &&
    left.clock === right.clock &&
    left.length === right.length &&
    left.eventId === right.eventId &&
    left.owner === right.owner
  )
}

export async function selectRangesToStore(
  ctx: DbContext,
  householdId: string,
  docId: string,
  ranges: OriginRange[],
): Promise<OriginRange[]> {
  const lasts = ranges.map((range) => ({
    client: range.client,
    clock: range.clock + range.length - 1,
  }))
  const found = await lookupOriginRanges(ctx, householdId, { docId }, lasts)
  return ranges.filter((range, index) => {
    const existing = found[index] ?? null
    if (existing === null || existing.clock + existing.length <= range.clock) return true
    if (isSameRange(existing, range)) return false
    throw new AppError('DOCUMENT_UPDATE_REJECTED', { reason: 'range_taken' })
  })
}
