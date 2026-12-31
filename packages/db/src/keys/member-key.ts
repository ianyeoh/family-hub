import { toMemberId } from '@family-hub/core'
import { householdPartition, type ItemKey } from './household-key'

const MEMBER_PREFIX = 'MEMBER#'

export function memberSortKeyPrefix(): string {
  return MEMBER_PREFIX
}

export function memberKey(householdId: string, memberId: string): ItemKey {
  return { pk: householdPartition(householdId), sk: `${MEMBER_PREFIX}${toMemberId(memberId)}` }
}
