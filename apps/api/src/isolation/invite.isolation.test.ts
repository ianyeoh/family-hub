import { findMembershipByUserId, listMembersWithProfiles } from '@family-hub/db'
import { describe, expect, it } from 'vitest'
import { createTestDb } from '../testing/create-test-db'
import { seedOpenInvite, send } from '../testing/invite-request'
import { createTestApp } from '../testing/test-app'
import { seedTwoHouseholds } from './two-households'

const db = await createTestDb()
const world = await seedTwoHouseholds(db)
const { app } = createTestApp(db)

describe('invite isolation', () => {
  it('a token of household A creates a member in household A only', async () => {
    const { token } = await seedOpenInvite(db, world.a.householdId, world.a.memberIds.adult ?? '')
    const joined = await send(app, 'POST', `/api/invites/${token}/join`, {
      body: { username: 'iso.member' },
    })
    expect(joined.status).toBe(200)

    const accepted = await send(app, 'POST', `/api/invites/${token}/accept`, {
      token: 'test-token-sub-iso_member~iso.member',
      body: { profile: { displayName: 'Iso', colour: '#a83412' } },
    })

    expect(accepted.status).toBe(200)
    expect(await findMembershipByUserId(db, 'sub-iso_member')).toMatchObject({
      householdId: world.a.householdId,
    })
    const inB = await listMembersWithProfiles(db, world.b.householdId)
    expect(inB.map((entry) => entry.member.userId)).not.toContain('sub-iso_member')
  })
})
