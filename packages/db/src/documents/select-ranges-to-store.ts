import { AppError, type OriginRange } from '@family-hub/core'
import type { DbContext } from '../client/db-context'
import { fitsKeyNumber } from '../keys/require-key-part'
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

function reject(reason: string): never {
  throw new AppError('DOCUMENT_UPDATE_REJECTED', { reason })
}

function requireSoundRanges(ranges: OriginRange[]): void {
  for (const range of ranges) {
    const last = range.clock + range.length - 1
    if (range.length < 1 || !fitsKeyNumber(range.clock) || !fitsKeyNumber(last)) {
      reject('range_out_of_bounds')
    }
  }
  const ordered = [...ranges].sort((a, b) => a.client - b.client || a.clock - b.clock)
  for (let index = 1; index < ordered.length; index += 1) {
    const previous = ordered[index - 1]
    const current = ordered[index]
    if (
      previous !== undefined &&
      current !== undefined &&
      previous.client === current.client &&
      previous.clock + previous.length > current.clock
    ) {
      reject('range_taken')
    }
  }
}

export async function selectRangesToStore(
  ctx: DbContext,
  householdId: string,
  docId: string,
  ranges: OriginRange[],
): Promise<OriginRange[]> {
  requireSoundRanges(ranges)
  const lasts = ranges.map((range) => ({
    client: range.client,
    clock: range.clock + range.length - 1,
  }))
  const found = await lookupOriginRanges(ctx, householdId, { docId }, lasts)
  return ranges.filter((range, index) => {
    const existing = found[index] ?? null
    if (existing === null || existing.clock + existing.length <= range.clock) return true
    if (isSameRange(existing, range)) return false
    reject('range_taken')
  })
}
