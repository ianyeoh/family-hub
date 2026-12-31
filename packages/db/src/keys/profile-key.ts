import { toMemberId } from '@family-hub/core'
import { householdPartition, type ItemKey } from './household-key'

const PROFILE_PREFIX = 'PROFILE#'

export function profileSortKeyPrefix(): string {
  return PROFILE_PREFIX
}

export function profileKey(householdId: string, memberId: string): ItemKey {
  return { pk: householdPartition(householdId), sk: `${PROFILE_PREFIX}${toMemberId(memberId)}` }
}
