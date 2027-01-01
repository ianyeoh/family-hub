import { householdPartition } from './household-key'
import { requireTokenHash } from './require-key-part'
import type { UserIndexKey } from './user-index-key'

export function inviteTokenIndexPartition(tokenHash: string): string {
  return `INVITE#${requireTokenHash(tokenHash)}`
}

export function inviteTokenIndexKey(tokenHash: string, householdId: string): UserIndexKey {
  return {
    gsi1pk: inviteTokenIndexPartition(tokenHash),
    gsi1sk: householdPartition(householdId),
  }
}
