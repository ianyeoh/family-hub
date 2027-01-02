import { PutCommand } from '@aws-sdk/lib-dynamodb'
import { describe, expect, it } from 'vitest'
import type { HouseholdId, IsoInstant, Member } from '@family-hub/core'
import { buildMember, buildProfile } from '@family-hub/core/testing'
import { listMembersWithProfiles, memberKey, profileKey } from '../src/index'
import { toMemberItem, toProfileItem } from '../src/mappers/item-builders'
import { createTestTable } from './create-test-table'
import { seedHousehold } from './seed-household'
import { newMemberId } from './test-ids'

const ctx = await createTestTable()

async function putItem(item: Record<string, unknown>): Promise<void> {
  await ctx.client.send(new PutCommand({ TableName: ctx.tableName, Item: item }))
}

async function putMemberWithProfile(
  householdId: HouseholdId,
  overrides: { createdAt: IsoInstant; removedAt?: IsoInstant },
): Promise<Member> {
  const member = buildMember({
    id: newMemberId(),
    householdId,
    userId: null,
    createdAt: overrides.createdAt,
    removedAt: overrides.removedAt ?? null,
  })
  const profile = buildProfile({ memberId: member.id })
  await putItem({ ...memberKey(householdId, member.id), ...toMemberItem(member) })
  await putItem({
    ...profileKey(householdId, member.id),
    ...toProfileItem(householdId, profile, overrides.createdAt),
  })
  return member
}

describe('listMembersWithProfiles', () => {
  it('returns only the given household members', async () => {
    const mine = await seedHousehold(ctx, { displayName: 'Mine' })
    await seedHousehold(ctx, { displayName: 'Theirs' })

    const result = await listMembersWithProfiles(ctx, mine.household.id)

    expect(result.map((entry) => entry.profile.displayName)).toEqual(['Mine'])
    expect(result[0]?.member.id).toBe(mine.member.id)
  })

  it('leaves out removed members that still have a profile', async () => {
    const { household, member } = await seedHousehold(ctx)
    const removed = await putMemberWithProfile(household.id, {
      createdAt: '2026-02-01T00:00:00.000Z',
      removedAt: '2026-03-01T00:00:00.000Z',
    })

    const result = await listMembersWithProfiles(ctx, household.id)

    expect(result.map((entry) => entry.member.id)).toEqual([member.id])
    expect(result.map((entry) => entry.member.id)).not.toContain(removed.id)
  })

  it('orders members by creation time whatever the insertion order', async () => {
    const { household, member } = await seedHousehold(ctx, {
      memberCreatedAt: '2026-01-05T00:00:00.000Z',
    })
    const latest = await putMemberWithProfile(household.id, {
      createdAt: '2026-03-05T00:00:00.000Z',
    })
    const earliest = await putMemberWithProfile(household.id, {
      createdAt: '2026-01-01T00:00:00.000Z',
    })
    const middle = await putMemberWithProfile(household.id, {
      createdAt: '2026-02-05T00:00:00.000Z',
    })

    const result = await listMembersWithProfiles(ctx, household.id)

    expect(result.map((entry) => entry.member.id)).toEqual([
      earliest.id,
      member.id,
      middle.id,
      latest.id,
    ])
  })

  it('leaves out members without a profile', async () => {
    const { household, member } = await seedHousehold(ctx)
    const orphan = buildMember({ id: newMemberId(), householdId: household.id, userId: null })
    await putItem({ ...memberKey(household.id, orphan.id), ...toMemberItem(orphan) })

    const result = await listMembersWithProfiles(ctx, household.id)

    expect(result.map((entry) => entry.member.id)).toEqual([member.id])
  })

  it('leaves out a member with a retired role instead of failing the whole list', async () => {
    const { household, member } = await seedHousehold(ctx)
    const retired = buildMember({ id: newMemberId(), householdId: household.id, userId: null })
    await putItem({
      ...memberKey(household.id, retired.id),
      ...toMemberItem(retired),
      role: 'guest',
    })
    await putItem({
      ...profileKey(household.id, retired.id),
      ...toProfileItem(household.id, buildProfile({ memberId: retired.id }), household.createdAt),
    })

    const result = await listMembersWithProfiles(ctx, household.id)

    expect(result.map((entry) => entry.member.id)).toEqual([member.id])
  })

  it('lists a member whose stored colour is no longer in the palette', async () => {
    const { household, member } = await seedHousehold(ctx)
    const retired = buildMember({ id: newMemberId(), householdId: household.id, userId: null })
    const profile = buildProfile({ memberId: retired.id })
    await putItem({ ...memberKey(household.id, retired.id), ...toMemberItem(retired) })
    await putItem({
      ...profileKey(household.id, retired.id),
      ...toProfileItem(household.id, profile, '2026-02-01T00:00:00.000Z'),
      colour: '#123456',
    })

    const result = await listMembersWithProfiles(ctx, household.id)

    expect(result.map((entry) => entry.member.id)).toEqual([member.id, retired.id])
    expect(result[1]?.profile.colour).toBe('#123456')
  })
})
