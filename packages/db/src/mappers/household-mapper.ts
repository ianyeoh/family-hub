import { isHouseholdId, type Household } from '@family-hub/core'
import { readNullableString, readOf, readString, readWeekStart, type Item } from './item-fields'

export function mapHousehold(item: Item): Household {
  return {
    id: readOf(item, 'hhId', isHouseholdId),
    name: readString(item, 'name'),
    homeTz: readString(item, 'homeTz'),
    weekStartsOn: readWeekStart(item, 'weekStartsOn'),
    createdAt: readString(item, 'createdAt'),
    deleteRequestedAt: readNullableString(item, 'deleteRequestedAt'),
    purgeAt: readNullableString(item, 'purgeAt'),
  }
}
