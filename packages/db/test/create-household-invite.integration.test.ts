import { GetCommand } from '@aws-sdk/lib-dynamodb'
import { describe, expect, it } from 'vitest'
import { buildHousehold, buildMember, buildProfile } from '@family-hub/core/testing'
import {
  createHouseholdWithFirstMember,
  type CreateHouseholdInput,
  householdIndexKey,
  inviteItemKey,
  listHouseholdIds,
} from '../src/index'
import { createTestTable } from './create-test-table'
import { seedClaimedFoundInvite } from './seed-found-invite'
import { newHouseholdId, newMemberId, newUserId } from './test-ids'

const ctx = await createTestTable()

async function build(sub: string, inviteSub = sub): Promise<CreateHouseholdInput> {
  const household = buildHousehold({ id: newHouseholdId() })
  const member = buildMember({ id: newMemberId(), householdId: household.id, userId: sub })
  const invite = await seedClaimedFoundInvite(ctx, inviteSub)
  return { household, member, profile: buildProfile({ memberId: member.id }), invite }
}

async function get(key: { pk: string; sk: string }): Promise<Record<string, unknown> | undefined> {
  return (
    await ctx.client.send(
      new GetCommand({ TableName: ctx.tableName, Key: { pk: key.pk, sk: key.sk } }),
    )
  ).Item
}

describe('createHouseholdWithFirstMember invite and index marker', () => {
  it('marks the found invite used and removes its claim keys', async () => {
    const input = await build(newUserId())
    await createHouseholdWithFirstMember(ctx, input)
    const stored = await get(inviteItemKey(input.invite))
    expect(stored).toMatchObject({ status: 'used', usedBy: input.member.id })
    for (const name of ['gsi1pk', 'gsi1sk', 'gsi2pk', 'gsi2sk'])
      expect(stored).not.toHaveProperty(name)
  })

  it('refuses when claimantSub differs from the member login and writes nothing', async () => {
    const input = await build(newUserId(), newUserId())
    const error = await createHouseholdWithFirstMember(ctx, input).catch((e: unknown) => e)
    expect(error).toMatchObject({ code: 'INVITE_CONFLICT' })
    expect(await get(householdIndexKey(input.household.id))).toBeUndefined()
    expect(await get(inviteItemKey(input.invite))).toMatchObject({ status: 'claimed' })
  })

  it('writes the household index marker with entity and hhId only', async () => {
    const input = await build(newUserId())
    await createHouseholdWithFirstMember(ctx, input)
    expect(await get(householdIndexKey(input.household.id))).toEqual({
      ...householdIndexKey(input.household.id),
      entity: 'household-index',
      hhId: input.household.id,
    })
  })

  it('lists the household id from the marker', async () => {
    const input = await build(newUserId())
    await createHouseholdWithFirstMember(ctx, input)
    expect(await listHouseholdIds(ctx)).toContain(input.household.id)
  })
})
