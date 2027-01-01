import { describe, expect, it } from 'vitest'
import {
  findInviteByToken,
  listCleanupMemberInvites,
  listHouseholdIds,
  claimInvite,
} from '../src/index'
import { createTestTable } from './create-test-table'
import { NOW, putHouseholdMarker, seedWithInvite } from './invite-fixtures'
import { seedHousehold } from './seed-household'

const ctx = await createTestTable()

describe('findInviteByToken', () => {
  it('finds a member invite through the token index', async () => {
    const { invite } = await seedWithInvite(ctx)

    expect(await findInviteByToken(ctx, invite.tokenHash)).toMatchObject({
      id: invite.id,
      kind: 'member',
      householdId: invite.householdId,
    })
  })
})

describe('listHouseholdIds', () => {
  it('returns the ids of households that have a marker and no other household', async () => {
    const withMarker = await seedHousehold(ctx)
    await seedHousehold(ctx)
    await putHouseholdMarker(ctx, withMarker.household.id)

    expect(await listHouseholdIds(ctx)).toEqual([withMarker.household.id])
  })
})

describe('listCleanupMemberInvites', () => {
  it('lists claimed invites of one household only', async () => {
    const mine = await seedWithInvite(ctx)
    const other = await seedWithInvite(ctx)
    await claimInvite(ctx, mine.seeded.household.id, mine.invite, { username: 'maria', now: NOW })
    await claimInvite(ctx, other.seeded.household.id, other.invite, { username: 'pedro', now: NOW })

    const listed = await listCleanupMemberInvites(ctx, mine.seeded.household.id)

    expect(listed.map((item) => item.id)).toEqual([mine.invite.id])
  })
})
