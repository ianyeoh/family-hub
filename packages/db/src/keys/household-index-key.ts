import { toHouseholdId } from '@family-hub/core'
import { householdPartition } from './household-key'

export interface HouseholdIndexKey {
  pk: string
  sk: string
  gsi2pk: string
  gsi2sk: string
}

export const HOUSEHOLDS_PARTITION = 'HOUSEHOLDS'

export function householdIndexKey(householdId: string): HouseholdIndexKey {
  const partition = householdPartition(householdId)
  return { pk: partition, sk: 'INDEX', gsi2pk: HOUSEHOLDS_PARTITION, gsi2sk: partition }
}

export function householdIdFromIndexSortKey(sortKey: string): string {
  return toHouseholdId(sortKey.split('#')[1] ?? '')
}
