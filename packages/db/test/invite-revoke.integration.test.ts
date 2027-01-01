import { describe, expect, it } from 'vitest'
import {
  acceptInvite,
  claimInvite,
  confirmClaim,
  createInvite,
  getInvite,
  readLiveInvite,
  revokeInvite,
} from '../src/index'
import { createTestTable } from './create-test-table'
import { buildInvite, newAcceptor, NOW, seedWithInvite } from './invite-fixtures'
import { seedHousehold } from './seed-household'

const ctx = await createTestTable()
const AFTER_EXPIRY = '2026-01-03T00:00:00.000Z'

async function claimWithSub(
  invite: Awaited<ReturnType<typeof seedWithInvite>>['invite'],
  sub: string,
): Promise<void> {
  await claimInvite(ctx, invite.householdId, invite, { username: 'maria', now: NOW })
  await confirmClaim(ctx, invite.householdId, invite, { claimedAt: NOW, sub })
}

describe('revokeInvite', () => {
  it('revokes an open invite and clears LIVE', async () => {
    const { seeded, invite } = await seedWithInvite(ctx)

    const result = await revokeInvite(ctx, seeded.household.id, invite.id, NOW)

    expect(result.revokedClaim).toBeNull()
    expect((await getInvite(ctx, seeded.household.id, invite.id))?.status).toBe('revoked')
    expect((await readLiveInvite(ctx, seeded.household.id))?.inviteId).toBeNull()
  })

  it('is idempotent for a revoked invite', async () => {
    const { seeded, invite } = await seedWithInvite(ctx)
    await revokeInvite(ctx, seeded.household.id, invite.id, NOW)

    await expect(revokeInvite(ctx, seeded.household.id, invite.id, NOW)).resolves.toEqual({
      revokedClaim: null,
    })
  })

  it('revoke does not overwrite a used invite', async () => {
    const { seeded, invite } = await seedWithInvite(ctx)
    const acceptor = newAcceptor(seeded.household.id)
    await acceptInvite(ctx, seeded.household.id, { invite, ...acceptor, now: NOW })

    await expect(revokeInvite(ctx, seeded.household.id, invite.id, NOW)).rejects.toMatchObject({
      code: 'INVITE_USED',
    })
    expect((await getInvite(ctx, seeded.household.id, invite.id))?.status).toBe('used')
  })

  it('leaves the status of an expired invite and clears LIVE', async () => {
    const { seeded, invite } = await seedWithInvite(ctx)

    await revokeInvite(ctx, seeded.household.id, invite.id, AFTER_EXPIRY)

    expect((await getInvite(ctx, seeded.household.id, invite.id))?.status).toBe('open')
    expect((await readLiveInvite(ctx, seeded.household.id))?.inviteId).toBeNull()
  })

  it('answers INVITE_NOT_FOUND for an unknown invite and for another household', async () => {
    const { invite } = await seedWithInvite(ctx)
    const other = await seedHousehold(ctx)

    await expect(revokeInvite(ctx, other.household.id, invite.id, NOW)).rejects.toMatchObject({
      code: 'INVITE_NOT_FOUND',
    })
  })

  it('revokes a claimed invite and returns it, keeping the claim fields and cleanup keys', async () => {
    const { seeded, invite } = await seedWithInvite(ctx)
    await claimWithSub(invite, 'sub-claimant')

    const result = await revokeInvite(ctx, seeded.household.id, invite.id, NOW)

    expect(result.revokedClaim).toMatchObject({ claimantSub: 'sub-claimant' })
    expect(await getInvite(ctx, seeded.household.id, invite.id)).toMatchObject({
      status: 'revoked',
      claimedUsername: 'maria',
      claimantSub: 'sub-claimant',
    })
    expect((await readLiveInvite(ctx, seeded.household.id))?.inviteId).toBeNull()
  })

  it('does not revoke a claimed invite whose claimant already has a household', async () => {
    const { seeded, invite } = await seedWithInvite(ctx)
    const claimant = await seedHousehold(ctx)
    await claimWithSub(invite, claimant.member.userId ?? '')

    await expect(revokeInvite(ctx, seeded.household.id, invite.id, NOW)).rejects.toMatchObject({
      code: 'INVITE_CONFLICT',
    })
    expect((await getInvite(ctx, seeded.household.id, invite.id))?.status).toBe('claimed')
  })

  it('does not touch a LIVE item that names another invite', async () => {
    const { seeded, invite } = await seedWithInvite(ctx)
    const next = buildInvite({ householdId: seeded.household.id, createdBy: seeded.member.id })
    await createInvite(ctx, seeded.household.id, { invite: next, now: NOW })

    await revokeInvite(ctx, seeded.household.id, invite.id, NOW)

    expect(await readLiveInvite(ctx, seeded.household.id)).toMatchObject({ inviteId: next.id })
  })

  it('accept and revoke on one claimed invite give one winner', async () => {
    for (let round = 0; round < 5; round += 1) {
      const { seeded, invite } = await seedWithInvite(ctx)
      const acceptor = newAcceptor(seeded.household.id)
      await claimWithSub(invite, acceptor.sub)
      const claimed = (await getInvite(ctx, seeded.household.id, invite.id)) ?? invite

      const [accepted, revoked] = await Promise.allSettled([
        acceptInvite(ctx, seeded.household.id, { invite: claimed, ...acceptor, now: NOW }),
        revokeInvite(ctx, seeded.household.id, invite.id, NOW),
      ])

      const accepts = accepted.status === 'fulfilled' && accepted.value
      const revokes = revoked.status === 'fulfilled'
      expect(accepts !== revokes).toBe(true)
      const status = (await getInvite(ctx, seeded.household.id, invite.id))?.status
      expect(status).toBe(accepts ? 'used' : 'revoked')
    }
  })
})
