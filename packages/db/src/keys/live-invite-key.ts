import { householdPartition, type ItemKey } from './household-key'

export function liveInviteKey(householdId: string): ItemKey {
  return { pk: householdPartition(householdId), sk: 'INVITE#LIVE' }
}
