import { QueryCommand } from '@aws-sdk/lib-dynamodb'
import { getInvite, householdPartition, memberSortKeyPrefix } from '@family-hub/db'
import { describe, expect, it } from 'vitest'
import { createTestDb } from '../testing/create-test-db'
import { seedOpenInvite, send } from '../testing/invite-request'
import { createTestApp } from '../testing/test-app'
import { seedTwoHouseholds } from './two-households'

const db = await createTestDb()
const world = await seedTwoHouseholds(db)
const { app } = createTestApp(db)

async function memberIds(householdId: string): Promise<string[]> {
  const result = await db.client.send(
    new QueryCommand({
      TableName: db.tableName,
      KeyConditionExpression: 'pk = :pk AND begins_with(sk, :prefix)',
      ExpressionAttributeValues: {
        ':pk': householdPartition(householdId),
        ':prefix': memberSortKeyPrefix(),
      },
    }),
  )
  return (result.Items ?? []).map((item) => String(item['sk'])).sort()
}

async function joinAndAccept(token: string, username: string): Promise<void> {
  const joined = await send(app, 'POST', `/api/invites/${token}/join`, { body: { username } })
  expect(joined.status).toBe(200)
  const accepted = await send(app, 'POST', `/api/invites/${token}/accept`, {
    token: `test-token-sub-${username.replaceAll('.', '_')}~${username}`,
    body: { profile: { displayName: 'Joiner', colour: '#a83412' } },
  })
  expect(accepted.status).toBe(200)
}

describe('join isolation', () => {
  it('a join of household A creates a member in household A only', async () => {
    const { token } = await seedOpenInvite(db, world.a.householdId, world.a.memberIds.adult ?? '')
    const beforeA = await memberIds(world.a.householdId)
    const beforeB = await memberIds(world.b.householdId)

    await joinAndAccept(token, 'join.only.a')

    const afterA = await memberIds(world.a.householdId)
    expect(afterA).toHaveLength(beforeA.length + 1)
    expect(afterA).toEqual(expect.arrayContaining(beforeA))
    expect(await memberIds(world.b.householdId)).toEqual(beforeB)
  })

  it('a join with an invite of household A never adds a member to household B', async () => {
    const inviteA = await seedOpenInvite(db, world.a.householdId, world.a.memberIds.adult ?? '')
    const inviteB = await seedOpenInvite(db, world.b.householdId, world.b.memberIds.adult ?? '')
    const beforeB = await memberIds(world.b.householdId)

    const joined = await send(app, 'POST', `/api/invites/${inviteA.token}/join`, {
      body: { username: 'join.never.b' },
    })

    expect(joined.status).toBe(200)
    expect(await memberIds(world.b.householdId)).toEqual(beforeB)
    const claimed = await getInvite(db, world.a.householdId, inviteA.invite.id)
    expect(claimed).toMatchObject({ status: 'claimed', claimedUsername: 'join.never.b' })
    const untouched = await getInvite(db, world.b.householdId, inviteB.invite.id)
    expect(untouched).toMatchObject({ status: 'open', claimedUsername: null, claimantSub: null })
  })
})
