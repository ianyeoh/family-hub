import { isHouseholdId, isMemberId, isRole, type Member, type Role } from '@family-hub/core'
import { readNullableString, readOf, readString, type Item } from './item-fields'
import { UnknownRoleError } from './unknown-role-error'

const LEGACY_ROLES: ReadonlyMap<string, Role> = new Map<string, Role>([
  ['adult', 'admin'],
  ['child', 'member'],
])

function readRole(item: Item): Role {
  const stored = readString(item, 'role')
  if (isRole(stored)) return stored
  const legacy = LEGACY_ROLES.get(stored)
  if (legacy !== undefined) return legacy
  throw new UnknownRoleError(readString(item, 'memberId'))
}

export function mapMember(item: Item): Member {
  return {
    id: readOf(item, 'memberId', isMemberId),
    householdId: readOf(item, 'hhId', isHouseholdId),
    userId: readNullableString(item, 'userId'),
    role: readRole(item),
    createdAt: readString(item, 'createdAt'),
    removedAt: readNullableString(item, 'removedAt'),
  }
}
