import { householdPartition } from './household-key'
import { requireTokenHash } from './require-key-part'
import type { UserIndexKey } from './user-index-key'

export function inviteTokenIndexKey(tokenHash: string, householdId: string): UserIndexKey {
  return {
    gsi1pk: `INVITE#${requireTokenHash(tokenHash)}`,
    gsi1sk: householdPartition(householdId),
  }
}
