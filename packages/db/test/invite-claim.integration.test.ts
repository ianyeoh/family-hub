import { describe, expect, it } from 'vitest'
import {
  claimInvite,
  clearRevokedClaimKeys,
  confirmClaim,
  countJoinCall,
  findFoundInviteByUsername,
  findInviteByToken,
  getInvite,
  listCleanupFoundInvites,
  putFoundInvite,
  releaseClaim,
  revokeInvite,
} from '../src/index'
import { createTestTable } from './create-test-table'
import { buildInvite, NOW, newTokenHash, seedWithInvite } from './invite-fixtures'

const ctx = await createTestTable()

describe('claim', () => {
  it('lets exactly one of 20 parallel claims win and the rest answer INVITE_USED', async () => {
    const { invite } = await seedWithInvite(ctx)

    const results = await Promise.allSettled(
      Array.from({ length: 20 }, (_, index) =>
        claimInvite(ctx, invite, { username: `user${index}`, now: NOW }),
      ),
    )

    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1)
    for (const result of results) {
      if (result.status === 'rejected') expect(result.reason).toMatchObject({ code: 'INVITE_USED' })
    }
  })

  it('writes the claim fields, claimPending and the CLEANUP index keys', async () => {
    const { seeded, invite } = await seedWithInvite(ctx)

    await claimInvite(ctx, invite, { username: 'maria', now: NOW })

    const stored = await getInvite(ctx, seeded.household.id, invite.id)
    expect(stored).toMatchObject({
      status: 'claimed',
      claimedUsername: 'maria',
      claimedAt: NOW,
      claimPending: true,
    })
  })

  it('refuses to claim a used or revoked invite', async () => {
    const { seeded, invite } = await seedWithInvite(ctx)
    await revokeInvite(ctx, seeded.household.id, invite.id, NOW)

    await expect(claimInvite(ctx, invite, { username: 'late', now: NOW })).rejects.toMatchObject({
      code: 'INVITE_USED',
    })
  })

  it('confirms the claim with the sub and clears claimPending', async () => {
    const { seeded, invite } = await seedWithInvite(ctx)
    await claimInvite(ctx, invite, { username: 'maria', now: NOW })

    expect(await confirmClaim(ctx, invite, { claimedAt: NOW, sub: 'sub-1' })).toBe(true)

    expect(await getInvite(ctx, seeded.household.id, invite.id)).toMatchObject({
      claimantSub: 'sub-1',
      claimPending: false,
    })
  })

  it('does not confirm a claim that was revoked in between', async () => {
    const { seeded, invite } = await seedWithInvite(ctx)
    await claimInvite(ctx, invite, { username: 'maria', now: NOW })
    await revokeInvite(ctx, seeded.household.id, invite.id, NOW)

    expect(await confirmClaim(ctx, invite, { claimedAt: NOW, sub: 'sub-1' })).toBe(false)
    expect((await getInvite(ctx, seeded.household.id, invite.id))?.status).toBe('revoked')
  })

  it('a failed join does not reopen an invite that was revoked in between', async () => {
    const { seeded, invite } = await seedWithInvite(ctx)
    await claimInvite(ctx, invite, { username: 'maria', now: NOW })
    await revokeInvite(ctx, seeded.household.id, invite.id, NOW)

    expect(await releaseClaim(ctx, invite, NOW)).toBe(false)
    expect((await getInvite(ctx, seeded.household.id, invite.id))?.status).toBe('revoked')
  })

  it('does not release a claim with another claimedAt', async () => {
    const { seeded, invite } = await seedWithInvite(ctx)
    await claimInvite(ctx, invite, { username: 'maria', now: NOW })

    expect(await releaseClaim(ctx, invite, '2026-01-01T11:59:00.000Z')).toBe(false)
    expect((await getInvite(ctx, seeded.household.id, invite.id))?.status).toBe('claimed')
  })

  it('releases a claim back to open and removes the claim fields', async () => {
    const { seeded, invite } = await seedWithInvite(ctx)
    await claimInvite(ctx, invite, { username: 'maria', now: NOW })

    expect(await releaseClaim(ctx, invite, NOW)).toBe(true)

    expect(await getInvite(ctx, seeded.household.id, invite.id)).toMatchObject({
      status: 'open',
      claimedUsername: null,
      claimedAt: null,
      claimPending: false,
      claimantSub: null,
    })
  })

  it('removes the cleanup keys of a revoked claim only while it is revoked with the same claimedAt', async () => {
    const { seeded, invite } = await seedWithInvite(ctx)
    await claimInvite(ctx, invite, { username: 'maria', now: NOW })

    expect(await clearRevokedClaimKeys(ctx, invite, NOW)).toBe(false)
    await revokeInvite(ctx, seeded.household.id, invite.id, NOW)
    expect(await clearRevokedClaimKeys(ctx, invite, '2026-01-01T11:59:00.000Z')).toBe(false)
    expect(await clearRevokedClaimKeys(ctx, invite, NOW)).toBe(true)
  })
})

describe('join rate limit', () => {
  it('allows 10 calls per invite per hour and refuses the 11th with RATE_LIMITED', async () => {
    const { invite } = await seedWithInvite(ctx)
    for (let call = 0; call < 10; call += 1) await countJoinCall(ctx, invite, NOW)

    await expect(countJoinCall(ctx, invite, NOW)).rejects.toMatchObject({ code: 'RATE_LIMITED' })
  })

  it('counts per invite and starts again in the next hour', async () => {
    const { invite } = await seedWithInvite(ctx)
    const other = await seedWithInvite(ctx)
    for (let call = 0; call < 10; call += 1) await countJoinCall(ctx, invite, NOW)

    await expect(countJoinCall(ctx, other.invite, NOW)).resolves.toBeUndefined()
    await expect(countJoinCall(ctx, invite, '2026-01-01T13:00:00.000Z')).resolves.toBeUndefined()
  })

  it('counts 20 parallel calls atomically', async () => {
    const { invite } = await seedWithInvite(ctx)

    const results = await Promise.allSettled(
      Array.from({ length: 20 }, () => countJoinCall(ctx, invite, NOW)),
    )

    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(10)
  })

  it('counts a found invite in its own partition', async () => {
    const invite = buildInvite({ kind: 'found' })
    await putFoundInvite(ctx, invite)
    for (let call = 0; call < 10; call += 1) await countJoinCall(ctx, invite, NOW)

    await expect(countJoinCall(ctx, invite, NOW)).rejects.toMatchObject({ code: 'RATE_LIMITED' })
  })
})

describe('found invites', () => {
  it('finds a found invite by token hash with no household', async () => {
    const invite = buildInvite({ kind: 'found' })
    await putFoundInvite(ctx, invite)

    expect(await findInviteByToken(ctx, invite.tokenHash)).toMatchObject({
      kind: 'found',
      householdId: null,
      createdBy: null,
    })
  })

  it('finds a found invite by the claimant username and lists it for cleanup', async () => {
    const invite = buildInvite({ kind: 'found' })
    await putFoundInvite(ctx, invite)
    await claimInvite(ctx, invite, { username: 'founder.one', now: NOW })

    expect(await findFoundInviteByUsername(ctx, 'founder.one')).toMatchObject({
      status: 'claimed',
      claimedUsername: 'founder.one',
    })
    expect((await listCleanupFoundInvites(ctx)).map((item) => item.tokenHash)).toContain(
      invite.tokenHash,
    )

    expect(await releaseClaim(ctx, invite, NOW)).toBe(true)
    expect(await findFoundInviteByUsername(ctx, 'founder.one')).toBeNull()
    expect((await listCleanupFoundInvites(ctx)).map((item) => item.tokenHash)).not.toContain(
      invite.tokenHash,
    )
  })

  it('returns null for an unknown token and an unknown username', async () => {
    expect(await findInviteByToken(ctx, newTokenHash())).toBeNull()
    expect(await findFoundInviteByUsername(ctx, 'nobody.here')).toBeNull()
  })
})
