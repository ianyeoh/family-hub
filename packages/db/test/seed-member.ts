import { PutCommand } from '@aws-sdk/lib-dynamodb'
import { buildMember, buildProfile } from '@family-hub/core/testing'
import type { Household, Member, Role } from '@family-hub/core'
import { memberKey, profileKey, type DbContext } from '../src/index'
import { toMemberItem, toProfileItem } from '../src/mappers/item-builders'
import { newMemberId, newUserId } from './test-ids'

export async function seedMember(
  ctx: DbContext,
  household: Household,
  overrides: { role: Role; userId?: string | null },
): Promise<Member> {
  const member = buildMember({
    id: newMemberId(),
    householdId: household.id,
    role: overrides.role,
    userId: overrides.userId === undefined ? newUserId() : overrides.userId,
  })
  const profile = buildProfile({ memberId: member.id, displayName: 'Sam' })
  const items = [
    { ...memberKey(household.id, member.id), ...toMemberItem(member) },
    {
      ...profileKey(household.id, member.id),
      ...toProfileItem(household.id, profile, household.createdAt),
    },
  ]
  for (const Item of items) {
    await ctx.client.send(new PutCommand({ TableName: ctx.tableName, Item }))
  }
  return member
}
