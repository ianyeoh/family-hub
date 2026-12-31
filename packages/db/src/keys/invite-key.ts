import { toInviteId } from '@family-hub/core'
import { householdPartition, type ItemKey } from './household-key'

export function inviteKey(householdId: string, inviteId: string): ItemKey {
  return { pk: householdPartition(householdId), sk: `INVITE#${toInviteId(inviteId)}` }
}
