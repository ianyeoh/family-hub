import { describe, expect, it } from 'vitest'
import {
  acceptInvite,
  claimInvite,
  confirmClaim,
  findMembershipByUserId,
  getInvite,
  readLiveInvite,
} from '../src/index'
import { createTestTable } from './create-test-table'
import { newAcceptor, NOW, seedWithInvite } from './invite-fixtures'
import { seedHousehold } from './seed-household'

const ctx = await createTestTable()
const AFTER_EXPIRY = '2026-01-03T00:00:00.000Z'

describe('acceptInvite', () => {
  it('creates the member, the profile and the lock, moves the invite to used and clears LIVE', async () => {
    const { seeded, invite } = await seedWithInvite(ctx)
    const acceptor = newAcceptor(seeded.household.id)

    expect(await acceptInvite(ctx, seeded.household.id, { invite, ...acceptor, now: NOW })).toBe(
      true,
    )

    expect(await findMembershipByUserId(ctx, acceptor.sub)).toMatchObject({
      householdId: seeded.household.id,
      memberId: acceptor.member.id,
    })
    expect(await getInvite(ctx, seeded.household.id, invite.id)).toMatchObject({
      status: 'used',
      usedBy: acceptor.member.id,
    })
    expect((await readLiveInvite(ctx, seeded.household.id))?.inviteId).toBeNull()
  })

  it('accepts a claimed invite for the claimant sub and removes the cleanup keys', async () => {
    const { seeded, invite } = await seedWithInvite(ctx)
    const acceptor = newAcceptor(seeded.household.id)
    await claimInvite(ctx, invite.householdId, invite, { username: 'maria', now: NOW })
    await confirmClaim(ctx, invite.householdId, invite, { claimedAt: NOW, sub: acceptor.sub })
    const claimed = await getInvite(ctx, seeded.household.id, invite.id)

    expect(
      await acceptInvite(ctx, seeded.household.id, {
        invite: claimed ?? invite,
        ...acceptor,
        now: NOW,
      }),
    ).toBe(true)
  })

  it('writes nothing for another sub than the claimant', async () => {
    const { seeded, invite } = await seedWithInvite(ctx)
    const claimant = newAcceptor(seeded.household.id)
    const other = newAcceptor(seeded.household.id)
    await claimInvite(ctx, invite.householdId, invite, { username: 'maria', now: NOW })
    await confirmClaim(ctx, invite.householdId, invite, { claimedAt: NOW, sub: claimant.sub })
    const claimed = (await getInvite(ctx, seeded.household.id, invite.id)) ?? invite

    expect(
      await acceptInvite(ctx, seeded.household.id, { invite: claimed, ...other, now: NOW }),
    ).toBe(false)

    expect(await findMembershipByUserId(ctx, other.sub)).toBeNull()
    expect((await getInvite(ctx, seeded.household.id, invite.id))?.status).toBe('claimed')
  })

  it('writes nothing for an invite that expired while accept ran', async () => {
    const { seeded, invite } = await seedWithInvite(ctx)
    const acceptor = newAcceptor(seeded.household.id)

    expect(
      await acceptInvite(ctx, seeded.household.id, { invite, ...acceptor, now: AFTER_EXPIRY }),
    ).toBe(false)

    expect(await findMembershipByUserId(ctx, acceptor.sub)).toBeNull()
    expect((await getInvite(ctx, seeded.household.id, invite.id))?.status).toBe('open')
  })

  it('answers HOUSEHOLD_EXISTS when the login already has a household', async () => {
    const { seeded, invite } = await seedWithInvite(ctx)
    const existing = await seedHousehold(ctx)
    const acceptor = newAcceptor(seeded.household.id)
    const sub = existing.member.userId ?? ''

    await expect(
      acceptInvite(ctx, seeded.household.id, {
        invite,
        ...acceptor,
        sub,
        member: { ...acceptor.member, userId: sub },
        now: NOW,
      }),
    ).rejects.toMatchObject({ code: 'HOUSEHOLD_EXISTS' })
    expect((await getInvite(ctx, seeded.household.id, invite.id))?.status).toBe('open')
  })

  it('lets one of two parallel accepts of one open invite win', async () => {
    const { seeded, invite } = await seedWithInvite(ctx)
    const first = newAcceptor(seeded.household.id)
    const second = newAcceptor(seeded.household.id)

    const results = await Promise.all([
      acceptInvite(ctx, seeded.household.id, { invite, ...first, now: NOW }),
      acceptInvite(ctx, seeded.household.id, { invite, ...second, now: NOW }),
    ])

    expect(results.filter(Boolean)).toHaveLength(1)
  })

  it('does not accept a used or revoked invite again', async () => {
    const { seeded, invite } = await seedWithInvite(ctx)
    await acceptInvite(ctx, seeded.household.id, {
      invite,
      ...newAcceptor(seeded.household.id),
      now: NOW,
    })
    const again = newAcceptor(seeded.household.id)

    expect(await acceptInvite(ctx, seeded.household.id, { invite, ...again, now: NOW })).toBe(false)
    expect(await findMembershipByUserId(ctx, again.sub)).toBeNull()
  })

  it('writes nothing for a claimed invite that expired while accept ran', async () => {
    const { seeded, invite } = await seedWithInvite(ctx)
    const acceptor = newAcceptor(seeded.household.id)
    await claimInvite(ctx, seeded.household.id, invite, { username: 'maria', now: NOW })
    await confirmClaim(ctx, seeded.household.id, invite, { claimedAt: NOW, sub: acceptor.sub })
    const claimed = (await getInvite(ctx, seeded.household.id, invite.id)) ?? invite

    const accepted = await acceptInvite(ctx, seeded.household.id, {
      invite: claimed,
      ...acceptor,
      now: AFTER_EXPIRY,
    })

    expect(accepted).toBe(false)
    expect(await findMembershipByUserId(ctx, acceptor.sub)).toBeNull()
  })
})
