import { householdPartition, type ItemKey } from './household-key'
import { requireHour, requireTokenHash } from './require-key-part'

export function joinRateLimitKey(
  householdId: string | null,
  tokenHash: string,
  hour: string,
): ItemKey {
  const hash = requireTokenHash(tokenHash)
  const suffix = requireHour(hour)
  return householdId === null
    ? { pk: `INVITE#${hash}`, sk: `RATE#JOIN#${suffix}` }
    : { pk: householdPartition(householdId), sk: `RATE#JOIN#${hash}#${suffix}` }
}
