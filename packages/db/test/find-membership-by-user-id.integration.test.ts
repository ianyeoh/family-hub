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

    expect(result).toEqual({ householdId: household.id, memberId: member.id, role: 'adult' })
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
