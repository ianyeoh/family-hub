import { GetCommand, QueryCommand } from '@aws-sdk/lib-dynamodb'
import { describe, expect, it } from 'vitest'
import { AppError } from '@family-hub/core'
import { buildHousehold, buildMember, buildProfile } from '@family-hub/core/testing'
import {
  createHouseholdWithFirstMember,
  householdKey,
  memberKey,
  profileKey,
  userLockKey,
} from '../src/index'
import { seedClaimedFoundInvite } from './seed-found-invite'
import { createTestTable } from './create-test-table'
import { newHouseholdId, newMemberId, newUserId } from './test-ids'

const ctx = await createTestTable()

async function newInput(
  userId: string = newUserId(),
): Promise<Parameters<typeof createHouseholdWithFirstMember>[1]> {
  const household = buildHousehold({ id: newHouseholdId() })
  const member = buildMember({ id: newMemberId(), householdId: household.id, userId })
  const invite = await seedClaimedFoundInvite(ctx, userId)
  return { household, member, profile: buildProfile({ memberId: member.id }), invite }
}

async function countItems(pk: string): Promise<number> {
  const result = await ctx.client.send(
    new QueryCommand({
      TableName: ctx.tableName,
      KeyConditionExpression: 'pk = :pk',
      ExpressionAttributeValues: { ':pk': pk },
    }),
  )
  return result.Count ?? 0
}

async function rejection(promise: Promise<unknown>): Promise<unknown> {
  return promise.then(
    () => null,
    (error: unknown) => error,
  )
}

describe('createHouseholdWithFirstMember', () => {
  it('stores household, member, profile and lock together', async () => {
    const input = await newInput()
    const { household, member, profile } = input

    await createHouseholdWithFirstMember(ctx, input)

    const get = async (key: {
      pk: string
      sk: string
    }): Promise<Record<string, unknown> | undefined> =>
      (await ctx.client.send(new GetCommand({ TableName: ctx.tableName, Key: key }))).Item
    expect((await get(householdKey(household.id)))?.['entity']).toBe('household')
    const storedMember = await get(memberKey(household.id, member.id))
    expect(storedMember?.['gsi1pk']).toBe(`USER#${member.userId ?? ''}`)
    expect(storedMember?.['hhId']).toBe(household.id)
    expect((await get(profileKey(household.id, profile.memberId)))?.['displayName']).toBe('Alex')
    expect((await get(userLockKey(member.userId ?? '')))?.['hhId']).toBe(household.id)
  })

  it('writes nothing when the household id already exists', async () => {
    const first = await newInput()
    await createHouseholdWithFirstMember(ctx, first)
    const second = await newInput()
    const clash = {
      ...second,
      household: { ...second.household, id: first.household.id },
      member: { ...second.member, householdId: first.household.id },
    }

    const error = await rejection(createHouseholdWithFirstMember(ctx, clash))

    expect(error).toMatchObject({ code: 'CONFLICT' })
    expect(await countItems(`USER#${second.member.userId ?? ''}`)).toBe(0)
  })

  it('writes nothing when the login already has a household', async () => {
    const userId = newUserId()
    await createHouseholdWithFirstMember(ctx, await newInput(userId))
    const second = await newInput(userId)

    const error = await rejection(createHouseholdWithFirstMember(ctx, second))

    expect(error).toMatchObject({ code: 'HOUSEHOLD_EXISTS' })
    expect(await countItems(`HH#${second.household.id}`)).toBe(0)
  })

  it('lets exactly one of two simultaneous creates for one login win', async () => {
    const userId = newUserId()

    const results = await Promise.allSettled([
      createHouseholdWithFirstMember(ctx, await newInput(userId)),
      createHouseholdWithFirstMember(ctx, await newInput(userId)),
    ])

    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1)
    const failed = results.find((result) => result.status === 'rejected')
    expect(failed?.status === 'rejected' ? failed.reason : null).toMatchObject({
      code: 'HOUSEHOLD_EXISTS',
    })
  })

  it('rejects a member without a login', async () => {
    const input = await newInput()

    const error = await rejection(
      createHouseholdWithFirstMember(ctx, { ...input, member: { ...input.member, userId: null } }),
    )

    expect(error).toMatchObject({ code: 'VALIDATION_FAILED' })
  })

  it('rejects a member from another household', async () => {
    const input = await newInput()

    const error = await rejection(
      createHouseholdWithFirstMember(ctx, {
        ...input,
        member: { ...input.member, householdId: newHouseholdId() },
      }),
    )

    expect(error).toMatchObject({ code: 'VALIDATION_FAILED' })
  })

  it('rejects a profile that belongs to another member', async () => {
    const input = await newInput()

    const error = await rejection(
      createHouseholdWithFirstMember(ctx, {
        ...input,
        profile: { ...input.profile, memberId: newMemberId() },
      }),
    )

    expect(error).toMatchObject({ code: 'VALIDATION_FAILED' })
  })

  it('rethrows a failure that is not a cancelled transaction', async () => {
    const input = await newInput()
    const broken = { ...ctx, tableName: `${ctx.tableName}-missing` }

    const error = await rejection(createHouseholdWithFirstMember(broken, input))

    expect(error).toBeInstanceOf(Error)
    expect(error).not.toBeInstanceOf(AppError)
  })
})
