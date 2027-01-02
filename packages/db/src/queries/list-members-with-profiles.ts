import type { Member, Profile } from '@family-hub/core'
import type { DbContext } from '../client/db-context'
import { householdPartition } from '../keys/household-key'
import { memberSortKeyPrefix } from '../keys/member-key'
import { profileSortKeyPrefix } from '../keys/profile-key'
import { mapMember } from '../mappers/member-mapper'
import { UnknownRoleError } from '../mappers/unknown-role-error'
import { mapProfile } from '../mappers/profile-mapper'
import type { Item } from '../mappers/item-fields'
import { queryAll } from './query-all'

export interface MemberWithProfile {
  member: Member
  profile: Profile
}

function mapMemberWithKnownRole(item: Item): Member[] {
  try {
    return [mapMember(item)]
  } catch (error) {
    if (error instanceof UnknownRoleError) return []
    throw error
  }
}

function queryBySortKeyPrefix(
  ctx: DbContext,
  householdId: string,
  prefix: string,
): ReturnType<typeof queryAll> {
  return queryAll(ctx, {
    KeyConditionExpression: 'pk = :pk AND begins_with(sk, :prefix)',
    ExpressionAttributeValues: { ':pk': householdPartition(householdId), ':prefix': prefix },
  })
}

export async function listMembersWithProfiles(
  ctx: DbContext,
  householdId: string,
): Promise<MemberWithProfile[]> {
  const [memberItems, profileItems] = await Promise.all([
    queryBySortKeyPrefix(ctx, householdId, memberSortKeyPrefix()),
    queryBySortKeyPrefix(ctx, householdId, profileSortKeyPrefix()),
  ])
  const profiles = new Map(
    profileItems.map((item) => mapProfile(item)).map((profile) => [profile.memberId, profile]),
  )
  return memberItems
    .flatMap((item) => mapMemberWithKnownRole(item))
    .filter((member) => member.removedAt === null)
    .flatMap((member) => {
      const profile = profiles.get(member.id)
      return profile === undefined ? [] : [{ member, profile }]
    })
    .sort((left, right) => left.member.createdAt.localeCompare(right.member.createdAt))
}
