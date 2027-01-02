import { QueryCommand } from '@aws-sdk/lib-dynamodb'
import { getInvite, householdPartition, memberSortKeyPrefix } from '@family-hub/db'
import { describe, expect, it } from 'vitest'
import { createTestDb } from '../testing/create-test-db'
import { seedOpenInvite, send } from '../testing/invite-request'
import { createTestApp } from '../testing/test-app'
import { seedTwoHouseholds, type HouseholdWorld } from './two-households'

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

async function joinOnly(
  own: HouseholdWorld,
  other: HouseholdWorld,
  username: string,
): Promise<void> {
  const invite = await seedOpenInvite(db, own.householdId, own.memberIds.admin ?? '')
  const otherInvite = await seedOpenInvite(db, other.householdId, other.memberIds.admin ?? '')
  const ownBefore = await memberIds(own.householdId)
  const otherBefore = await memberIds(other.householdId)

  const joined = await send(app, 'POST', `/api/invites/${invite.token}/join`, {
    body: { username },
  })

  expect(joined.status).toBe(200)
  expect(await memberIds(other.householdId)).toEqual(otherBefore)
  expect(await memberIds(own.householdId)).toEqual(ownBefore)
  const claimed = await getInvite(db, own.householdId, invite.invite.id)
  expect(claimed).toMatchObject({
    status: 'claimed',
    claimedUsername: username,
    claimantSub: `sub-${username.replaceAll('.', '_')}`,
    claimPending: false,
  })
  const untouched = await getInvite(db, other.householdId, otherInvite.invite.id)
  expect(untouched).toMatchObject({
    status: 'open',
    claimedUsername: null,
    claimantSub: null,
    claimPending: false,
  })
}

describe('join isolation', () => {
  it('a join of household A claims its invite and leaves household B untouched', async () => {
    await joinOnly(world.a, world.b, 'join.only.a')
  })

  it('a join of household B claims its invite and leaves household A untouched', async () => {
    await joinOnly(world.b, world.a, 'join.only.b')
  })
})
