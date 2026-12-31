import type { Household, IsoInstant, Member, Profile } from '@family-hub/core'
import { userIndexKey } from '../keys/user-index-key'
import type { Item } from './item-fields'

export function toHouseholdItem(household: Household): Item {
  return {
    entity: 'household',
    hhId: household.id,
    name: household.name,
    homeTz: household.homeTz,
    weekStartsOn: household.weekStartsOn,
    createdAt: household.createdAt,
    updatedAt: household.createdAt,
    deleteRequestedAt: household.deleteRequestedAt,
    purgeAt: household.purgeAt,
  }
}

export function toMemberItem(member: Member): Item {
  const login = member.userId === null ? {} : userIndexKey(member.userId, member.householdId)
  return {
    entity: 'member',
    hhId: member.householdId,
    memberId: member.id,
    userId: member.userId,
    role: member.role,
    createdAt: member.createdAt,
    updatedAt: member.createdAt,
    removedAt: member.removedAt,
    ...login,
  }
}

export function toProfileItem(householdId: string, profile: Profile, createdAt: IsoInstant): Item {
  return {
    entity: 'profile',
    hhId: householdId,
    memberId: profile.memberId,
    displayName: profile.displayName,
    colour: profile.colour,
    avatarKey: profile.avatarKey,
    createdAt,
    updatedAt: createdAt,
  }
}

export function toUserLockItem(userId: string, householdId: string, createdAt: IsoInstant): Item {
  return { entity: 'userLock', hhId: householdId, userId, createdAt, updatedAt: createdAt }
}
