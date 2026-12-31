import { PutCommand } from '@aws-sdk/lib-dynamodb'
import { describe, expect, it } from 'vitest'
import { buildMember } from '@family-hub/core/testing'
import { listMembersWithProfiles, memberKey } from '../src/index'
import { toMemberItem } from '../src/mappers/item-builders'
import { createTestTable } from './create-test-table'
import { seedHousehold } from './seed-household'
import { newMemberId } from './test-ids'

const ctx = await createTestTable()

describe('listMembersWithProfiles', () => {
  it('returns only the given household members', async () => {
    const mine = await seedHousehold(ctx, { displayName: 'Mine' })
    await seedHousehold(ctx, { displayName: 'Theirs' })

    const result = await listMembersWithProfiles(ctx, mine.household.id)

    expect(result.map((entry) => entry.profile.displayName)).toEqual(['Mine'])
    expect(result[0]?.member.id).toBe(mine.member.id)
  })

  it('leaves out removed members', async () => {
    const { household } = await seedHousehold(ctx)
    const removed = buildMember({
      id: newMemberId(),
      householdId: household.id,
      userId: null,
      removedAt: '2026-02-01T00:00:00.000Z',
    })
    await ctx.client.send(
      new PutCommand({
        TableName: ctx.tableName,
        Item: { ...memberKey(household.id, removed.id), ...toMemberItem(removed) },
      }),
    )

    const result = await listMembersWithProfiles(ctx, household.id)

    expect(result).toHaveLength(1)
  })

  it('orders members by creation time and leaves out members without a profile', async () => {
    const { household, member } = await seedHousehold(ctx, {
      memberCreatedAt: '2026-01-05T00:00:00.000Z',
    })
    const orphan = buildMember({ id: newMemberId(), householdId: household.id, userId: null })
    await ctx.client.send(
      new PutCommand({
        TableName: ctx.tableName,
        Item: { ...memberKey(household.id, orphan.id), ...toMemberItem(orphan) },
      }),
    )

    const result = await listMembersWithProfiles(ctx, household.id)

    expect(result.map((entry) => entry.member.id)).toEqual([member.id])
  })
})
