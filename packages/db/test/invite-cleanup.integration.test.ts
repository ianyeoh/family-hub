import { describe, expect, it } from 'vitest'
import {
  claimInvite,
  clearClaimKeys,
  confirmClaim,
  getInvite,
  listCleanupMemberInvites,
  releasePendingClaim,
  revokeInvite,
  userHasHousehold,
} from '../src/index'
import { createTestTable } from './create-test-table'
import { NOW, seedWithInvite } from './invite-fixtures'
import { seedHousehold } from './seed-household'
import { newUserId } from './test-ids'

const ctx = await createTestTable()

async function claimed(
  username: string,
): Promise<Awaited<ReturnType<typeof seedWithInvite>> & { householdId: string }> {
  const world = await seedWithInvite(ctx)
  await claimInvite(ctx, world.invite.householdId, world.invite, { username, now: NOW })
  return { ...world, householdId: world.seeded.household.id }
}

async function revokeClaimed(world: Awaited<ReturnType<typeof claimed>>): Promise<void> {
  await revokeInvite(ctx, world.householdId, world.invite.id, NOW)
}

describe('clearClaimKeys', () => {
  it('removes the keys of a revoked claim', async () => {
    const world = await claimed('clear.one')
    await revokeClaimed(world)

    const done = await clearClaimKeys(ctx, world.householdId, world.invite, {
      status: 'revoked',
      claimedAt: NOW,
    })

    expect(done).toBe(true)
    expect(await listCleanupMemberInvites(ctx, world.householdId)).toEqual([])
  })

  it('removes the keys of an expired claim that is still claimed', async () => {
    const world = await claimed('clear.two')

    const done = await clearClaimKeys(ctx, world.householdId, world.invite, {
      status: 'claimed',
      claimedAt: NOW,
    })

    expect(done).toBe(true)
    expect(await listCleanupMemberInvites(ctx, world.householdId)).toEqual([])
  })

  it('writes nothing when the status is not the one read', async () => {
    const world = await claimed('clear.three')

    const done = await clearClaimKeys(ctx, world.householdId, world.invite, {
      status: 'revoked',
      claimedAt: NOW,
    })

    expect(done).toBe(false)
    expect(await listCleanupMemberInvites(ctx, world.householdId)).toHaveLength(1)
  })

  it('writes nothing when claimedAt is not the one read', async () => {
    const world = await claimed('clear.four')

    const done = await clearClaimKeys(ctx, world.householdId, world.invite, {
      status: 'claimed',
      claimedAt: '2026-01-01T12:00:01.000Z',
    })

    expect(done).toBe(false)
    expect(await listCleanupMemberInvites(ctx, world.householdId)).toHaveLength(1)
  })
})

describe('releasePendingClaim', () => {
  it('releases a pending claim to open and removes the keys', async () => {
    const world = await claimed('release.one')

    const done = await releasePendingClaim(ctx, world.householdId, world.invite, NOW)

    expect(done).toBe(true)
    const stored = await getInvite(ctx, world.householdId, world.invite.id)
    expect(stored).toMatchObject({ status: 'open', claimedUsername: null, claimPending: false })
    expect(await listCleanupMemberInvites(ctx, world.householdId)).toEqual([])
  })

  it('does not release a claim that was revoked after it was read', async () => {
    const world = await claimed('release.two')
    await revokeClaimed(world)

    const done = await releasePendingClaim(ctx, world.householdId, world.invite, NOW)

    expect(done).toBe(false)
    expect((await getInvite(ctx, world.householdId, world.invite.id))?.status).toBe('revoked')
  })

  it('does not release a claim that is no longer pending', async () => {
    const world = await claimed('release.three')
    await confirmClaim(ctx, world.invite.householdId, world.invite, {
      claimedAt: NOW,
      sub: newUserId(),
    })

    const done = await releasePendingClaim(ctx, world.householdId, world.invite, NOW)

    expect(done).toBe(false)
    expect((await getInvite(ctx, world.householdId, world.invite.id))?.status).toBe('claimed')
  })

  it('does not release a claim with another claimedAt', async () => {
    const world = await claimed('release.four')

    const done = await releasePendingClaim(
      ctx,
      world.householdId,
      world.invite,
      '2026-01-01T12:00:01.000Z',
    )

    expect(done).toBe(false)
  })
})

describe('userHasHousehold', () => {
  it('is true for a member of a household and false for any other sub', async () => {
    const userId = newUserId()
    await seedHousehold(ctx, { userId })

    expect(await userHasHousehold(ctx, userId)).toBe(true)
    expect(await userHasHousehold(ctx, newUserId())).toBe(false)
  })
})
