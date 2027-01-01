import { toHouseholdId } from '@family-hub/core'
import { requireClaimedAt } from './require-key-part'

export interface CleanupInviteIndexKey {
  gsi2pk: string
  gsi2sk: string
}

export const FOUND_CLEANUP_SCOPE = 'found'

export function cleanupInvitePartition(scope: string): string {
  return `CLEANUP#${scope === FOUND_CLEANUP_SCOPE ? scope : toHouseholdId(scope)}`
}

export function cleanupInviteIndexKey(
  scope: string,
  claimedAt: string,
  id: string,
): CleanupInviteIndexKey {
  return {
    gsi2pk: cleanupInvitePartition(scope),
    gsi2sk: `${requireClaimedAt(claimedAt)}#${id}`,
  }
}
