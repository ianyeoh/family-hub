import { buildHousehold, buildMember, buildProfile } from '@family-hub/core/testing'
import type { Household, Member, Profile } from '@family-hub/core'
import { createHouseholdWithFirstMember, type DbContext } from '../src/index'
import { seedClaimedFoundInvite } from './seed-found-invite'
import { newHouseholdId, newMemberId, newUserId } from './test-ids'

export interface SeededHousehold {
  household: Household
  member: Member
  profile: Profile
}

export async function seedHousehold(
  ctx: DbContext,
  overrides: { userId?: string; memberCreatedAt?: string; displayName?: string } = {},
): Promise<SeededHousehold> {
  const household = buildHousehold({ id: newHouseholdId() })
  const member = buildMember({
    id: newMemberId(),
    householdId: household.id,
    userId: overrides.userId ?? newUserId(),
    createdAt: overrides.memberCreatedAt ?? household.createdAt,
  })
  const profile = buildProfile({
    memberId: member.id,
    displayName: overrides.displayName ?? 'Alex',
  })
  const invite = await seedClaimedFoundInvite(ctx, member.userId ?? '')
  await createHouseholdWithFirstMember(ctx, { household, member, profile, invite })
  return { household, member, profile }
}
