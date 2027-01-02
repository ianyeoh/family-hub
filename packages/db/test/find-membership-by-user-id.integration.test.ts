import { UpdateCommand } from '@aws-sdk/lib-dynamodb'
import { describe, expect, it } from 'vitest'
import { findMembershipByUserId, memberKey } from '../src/index'
import { createTestTable } from './create-test-table'
import { seedHousehold } from './seed-household'
import { newUserId } from './test-ids'

const ctx = await createTestTable()

describe('findMembershipByUserId', () => {
  it('finds the household for a login', async () => {
    const { household, member } = await seedHousehold(ctx)

    const result = await findMembershipByUserId(ctx, member.userId ?? '')

    expect(result).toEqual({ householdId: household.id, memberId: member.id, role: 'admin' })
  })

  it('returns null for an unknown login', async () => {
    expect(await findMembershipByUserId(ctx, newUserId())).toBeNull()
  })

  it('returns null for a removed member', async () => {
    const { household, member } = await seedHousehold(ctx)
    await ctx.client.send(
      new UpdateCommand({
        TableName: ctx.tableName,
        Key: memberKey(household.id, member.id),
        UpdateExpression: 'SET removedAt = :at',
        ExpressionAttributeValues: { ':at': '2026-02-01T00:00:00.000Z' },
      }),
    )

    expect(await findMembershipByUserId(ctx, member.userId ?? '')).toBeNull()
  })
})

describe('findMembershipByUserId role handling', () => {
  async function storeRole(householdId: string, memberId: string, role: string): Promise<void> {
    await ctx.client.send(
      new UpdateCommand({
        TableName: ctx.tableName,
        Key: memberKey(householdId, memberId),
        UpdateExpression: 'SET #r = :role',
        ExpressionAttributeNames: { '#r': 'role' },
        ExpressionAttributeValues: { ':role': role },
      }),
    )
  }

  it.each(['adult', 'child'])(
    'refuses the retired stored role %s with FORBIDDEN and the member id',
    async (stored) => {
      const { household, member } = await seedHousehold(ctx)
      await storeRole(household.id, member.id, stored)

      await expect(findMembershipByUserId(ctx, member.userId ?? '')).rejects.toMatchObject({
        code: 'FORBIDDEN',
        memberId: member.id,
      })
    },
  )

  it('refuses a stored role it does not know with FORBIDDEN and the member id', async () => {
    const { household, member } = await seedHousehold(ctx)
    await storeRole(household.id, member.id, 'guest')

    await expect(findMembershipByUserId(ctx, member.userId ?? '')).rejects.toMatchObject({
      code: 'FORBIDDEN',
      memberId: member.id,
    })
  })
})
