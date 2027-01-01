import { toHouseholdId } from '@family-hub/core'

export interface ItemKey {
  pk: string
  sk: string
}

const PARTITION_PREFIX = 'HH#'

export function householdPartition(householdId: string): string {
  return `${PARTITION_PREFIX}${toHouseholdId(householdId)}`
}

export function householdIdFromPartition(partition: string): string {
  return toHouseholdId(partition.slice(PARTITION_PREFIX.length))
}

export function householdKey(householdId: string): ItemKey {
  return { pk: householdPartition(householdId), sk: 'META' }
}
