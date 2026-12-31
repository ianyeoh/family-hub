import { toHouseholdId } from '@family-hub/core'

export interface ItemKey {
  pk: string
  sk: string
}

export function householdPartition(householdId: string): string {
  return `HH#${toHouseholdId(householdId)}`
}

export function householdKey(householdId: string): ItemKey {
  return { pk: householdPartition(householdId), sk: 'META' }
}
