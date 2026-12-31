import { isHouseholdId, isMemberId, type Member, type Role, ROLES } from '@family-hub/core'
import { readNullableString, readOf, readString, type Item } from './item-fields'

function isRoleName(value: string): value is Role {
  return ROLES.some((role) => role === value)
}

export function mapMember(item: Item): Member {
  return {
    id: readOf(item, 'memberId', isMemberId),
    householdId: readOf(item, 'hhId', isHouseholdId),
    userId: readNullableString(item, 'userId'),
    role: readOf(item, 'role', isRoleName),
    createdAt: readString(item, 'createdAt'),
    removedAt: readNullableString(item, 'removedAt'),
  }
}
