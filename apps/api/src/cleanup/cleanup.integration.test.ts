import { PutCommand } from '@aws-sdk/lib-dynamodb'
import {
  findFoundInviteByUsername,
  findInviteByToken,
  listCleanupFoundInvites,
  listCleanupMemberInvites,
  householdIndexKey,
  putFoundInvite,
  revokeInvite,
} from '@family-hub/db'
import { describe, expect, it } from 'vitest'
import { hashInviteToken } from '../invites/invite-secrets'
import { seedTwoHouseholds } from '../isolation/two-households'
import { buildFoundInvite } from '../testing/build-found-invite'
import { createTestDb } from '../testing/create-test-db'
import { createFakeIdentityProvider } from '../testing/fake-identity-provider'
import { seedOpenInvite, send } from '../testing/invite-request'
import { createTestApp } from '../testing/test-app'
import { createCleanupStore } from './cleanup-store'
import { deleteUnfinishedInviteUsers } from './delete-unfinished-invite-users'

const db = await createTestDb()
const world = await seedTwoHouseholds(db)
await db.client.send(
  new PutCommand({
    TableName: db.tableName,
    Item: { ...householdIndexKey(world.a.householdId), entity: 'household-index' },
  }),
)
const identity = createFakeIdentityProvider()
const { app } = createTestApp(db, { identity })
const adminId = world.a.memberIds.admin ?? ''
const PROFILE = { profile: { displayName: 'Sam', colour: '#b4560a' } }
const LATER = '2026-01-01T01:00:00.000Z'
const AFTER_EXPIRY = '2026-01-05T00:00:00.000Z'

function runAt(now: string): ReturnType<typeof deleteUnfinishedInviteUsers> {
  return deleteUnfinishedInviteUsers(
    { store: createCleanupStore(db), identity, writeLog: () => undefined },
    now,
  )
}

async function joined(username: string): Promise<{ token: string; id: string }> {
  const { token, invite } = await seedOpenInvite(db, world.a.householdId, adminId)
  await send(app, 'POST', `/api/invites/${token}/join`, { body: { username } })
  return { token, id: invite.id }
}

describe('deleteUnfinishedInviteUsers with DynamoDB Local', () => {
  it('never finds a claim that accept finished', async () => {
    const { token } = await joined('done.one')
    await send(app, 'POST', `/api/invites/${token}/accept`, {
      token: 'test-token-sub-done_one~done.one',
      body: PROFILE,
    })

    const summary = await runAt(AFTER_EXPIRY)

    expect(summary).toEqual({ deleted: 0, released: 0, skipped: 0, failed: 0 })
    expect(identity.users.has('done.one')).toBe(true)
  })

  it('deletes the login of a revoked claim and frees the username', async () => {
    const { id } = await joined('revoked.one')
    await revokeInvite(db, world.a.householdId, id, LATER)
    expect(identity.users.has('revoked.one')).toBe(true)

    const summary = await runAt(LATER)

    expect(summary.deleted).toBe(1)
    expect(identity.users.has('revoked.one')).toBe(false)
    expect(await listCleanupMemberInvites(db, world.a.householdId)).toEqual([])
    const next = await seedOpenInvite(db, world.a.householdId, adminId)
    const again = await send(app, 'POST', `/api/invites/${next.token}/join`, {
      body: { username: 'revoked.one' },
    })
    expect(again.status).toBe(200)
  })

  it('deletes the login of an expired claim and removes the keys', async () => {
    await joined('expired.one')

    const summary = await runAt(AFTER_EXPIRY)

    expect(summary.deleted).toBeGreaterThanOrEqual(1)
    expect(identity.users.has('expired.one')).toBe(false)
    expect(await listCleanupMemberInvites(db, world.a.householdId)).toEqual([])
  })

  it('leaves a claim younger than 5 minutes', async () => {
    await joined('young.one')

    await runAt('2026-01-01T00:04:00.000Z')

    expect(identity.users.has('young.one')).toBe(true)
  })

  it('cleans a claimed found invite through CLEANUP#found', async () => {
    const { token, invite } = buildFoundInvite()
    await putFoundInvite(db, null, invite)
    await send(app, 'POST', `/api/invites/${token}/join`, { body: { username: 'found.gone' } })
    expect(await listCleanupFoundInvites(db)).toHaveLength(1)

    await runAt(AFTER_EXPIRY)

    expect(identity.users.has('found.gone')).toBe(false)
    expect(await listCleanupFoundInvites(db)).toEqual([])
    expect(await findFoundInviteByUsername(db, 'found.gone')).toBeNull()
    const stored = await findInviteByToken(db, hashInviteToken(token))
    expect(stored?.status).toBe('claimed')
  })
})
