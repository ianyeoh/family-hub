import { householdPartition, type ItemKey } from './household-key'
import { requireMinute, requirePrincipalId } from './require-key-part'

export function rateLimitKey(householdId: string, principalId: string, minute: string): ItemKey {
  return {
    pk: householdPartition(householdId),
    sk: `RATE#${requirePrincipalId(principalId)}#${requireMinute(minute)}`,
  }
}
