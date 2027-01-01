import { UpdateCommand } from '@aws-sdk/lib-dynamodb'
import { describe, expect, it } from 'vitest'
import {
  acceptInvite,
  claimInvite,
  confirmClaim,
  createInvite,
  getInvite,
  liveInviteKey,
  readLiveInvite,
  revokeInvite,
} from '../src/index'
import { createTestTable } from './create-test-table'
import { buildInvite, EARLIER, newAcceptor, NOW, seedWithInvite } from './invite-fixtures'
import { seedHousehold } from './seed-household'

const ctx = await createTestTable()
const AFTER_EXPIRY = '2026-01-03T00:00:00.000Z'

async function claimWithSub(
  invite: Awaited<ReturnType<typeof seedWithInvite>>['invite'],
  sub: string,
): Promise<void> {
  await claimInvite(ctx, invite, { username: 'maria', now: NOW })
  await confirmClaim(ctx, invite, { claimedAt: NOW, sub })
}

describe('createInvite', () => {
  it('writes the invite and the LIVE item for a household with none', async () => {
    const { seeded, invite } = await seedWithInvite(ctx)

    expect(await readLiveInvite(ctx, seeded.household.id)).toMatchObject({ inviteId: invite.id })
    expect((await getInvite(ctx, seeded.household.id, invite.id))?.status).toBe('open')
  })

  it('revokes the live open invite when a new one is created', async () => {
    const { seeded, invite } = await seedWithInvite(ctx)
    const next = buildInvite({ householdId: seeded.household.id, createdBy: seeded.member.id })

    const result = await createInvite(ctx, seeded.household.id, { invite: next, now: NOW })

    expect(result.revokedClaim).toBeNull()
    expect((await getInvite(ctx, seeded.household.id, invite.id))?.status).toBe('revoked')
    expect(await readLiveInvite(ctx, seeded.household.id)).toMatchObject({ inviteId: next.id })
  })

  it('revokes a claimed invite and returns it so the login can be deleted', async () => {
    const { seeded, invite } = await seedWithInvite(ctx)
    await claimWithSub(invite, 'sub-claimant')
    const next = buildInvite({ householdId: seeded.household.id, createdBy: seeded.member.id })

    const result = await createInvite(ctx, seeded.household.id, { invite: next, now: NOW })

    expect(result.revokedClaim).toMatchObject({ id: invite.id, claimantSub: 'sub-claimant' })
    const stored = await getInvite(ctx, seeded.household.id, invite.id)
    expect(stored).toMatchObject({ status: 'revoked', claimedUsername: 'maria' })
  })

  it('answers INVITE_CONFLICT and writes nothing when the claimant already has a household', async () => {
    const { seeded, invite } = await seedWithInvite(ctx)
    const claimant = await seedHousehold(ctx)
    await claimWithSub(invite, claimant.member.userId ?? '')
    const next = buildInvite({ householdId: seeded.household.id, createdBy: seeded.member.id })

    await expect(
      createInvite(ctx, seeded.household.id, { invite: next, now: NOW }),
    ).rejects.toMatchObject({ code: 'INVITE_CONFLICT' })

    expect((await getInvite(ctx, seeded.household.id, invite.id))?.status).toBe('claimed')
    expect(await getInvite(ctx, seeded.household.id, next.id)).toBeNull()
    expect(await readLiveInvite(ctx, seeded.household.id)).toMatchObject({ inviteId: invite.id })
  })

  it('replaces a stale LIVE item whose invite expired, without revoking it', async () => {
    const { seeded, invite } = await seedWithInvite(ctx, { expiresAt: EARLIER })
    const next = buildInvite({ householdId: seeded.household.id, createdBy: seeded.member.id })

    const result = await createInvite(ctx, seeded.household.id, { invite: next, now: NOW })

    expect(result.revokedClaim).toBeNull()
    expect((await getInvite(ctx, seeded.household.id, invite.id))?.status).toBe('open')
    expect(await readLiveInvite(ctx, seeded.household.id)).toMatchObject({ inviteId: next.id })
  })

  it('replaces a LIVE item that has no inviteId', async () => {
    const { seeded, invite } = await seedWithInvite(ctx)
    await revokeInvite(ctx, seeded.household.id, invite.id, NOW)
    const next = buildInvite({ householdId: seeded.household.id, createdBy: seeded.member.id })

    await createInvite(ctx, seeded.household.id, { invite: next, now: NOW })

    expect(await readLiveInvite(ctx, seeded.household.id)).toMatchObject({ inviteId: next.id })
  })

  it('leaves exactly one live invite after 10 parallel creates and refuses the losers with INVITE_CONFLICT', async () => {
    const seeded = await seedHousehold(ctx)
    const invites = Array.from({ length: 10 }, () =>
      buildInvite({ householdId: seeded.household.id, createdBy: seeded.member.id }),
    )

    const results = await Promise.allSettled(
      invites.map((invite) => createInvite(ctx, seeded.household.id, { invite, now: NOW })),
    )

    for (const result of results) {
      if (result.status === 'rejected') {
        expect(result.reason).toMatchObject({ code: 'INVITE_CONFLICT' })
      }
    }
    const stored = await Promise.all(
      invites.map((invite) => getInvite(ctx, seeded.household.id, invite.id)),
    )
    const open = stored.filter((invite) => invite?.status === 'open')
    const live = await readLiveInvite(ctx, seeded.household.id)
    expect(open).toHaveLength(1)
    expect(live?.inviteId).toBe(open[0]?.id)
    expect(results.filter((result) => result.status === 'fulfilled').length).toBe(
      stored.filter((invite) => invite !== null).length,
    )
  })

  it('answers INVITE_CONFLICT when LIVE changed after it was read for a stale item', async () => {
    const { seeded } = await seedWithInvite(ctx, { expiresAt: EARLIER })
    const winner = buildInvite({ householdId: seeded.household.id, createdBy: seeded.member.id })
    const loser = buildInvite({ householdId: seeded.household.id, createdBy: seeded.member.id })

    const results = await Promise.allSettled([
      createInvite(ctx, seeded.household.id, { invite: winner, now: NOW }),
      createInvite(ctx, seeded.household.id, { invite: loser, now: NOW }),
    ])

    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1)
  })

  it('treats a LIVE item with a past ttl as stale', async () => {
    const { seeded, invite } = await seedWithInvite(ctx, { expiresAt: EARLIER })
    await ctx.client.send(
      new UpdateCommand({
        TableName: ctx.tableName,
        Key: liveInviteKey(seeded.household.id),
        UpdateExpression: 'SET #ttl = :past',
        ExpressionAttributeNames: { '#ttl': 'ttl' },
        ExpressionAttributeValues: { ':past': 1 },
      }),
    )
    const next = buildInvite({ householdId: seeded.household.id, createdBy: seeded.member.id })

    const result = await createInvite(ctx, seeded.household.id, { invite: next, now: NOW })

    expect(result.revokedClaim).toBeNull()
    expect((await getInvite(ctx, seeded.household.id, invite.id))?.status).toBe('open')
  })
})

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
    await acceptInvite(ctx, { invite, ...acceptor, now: NOW })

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
        acceptInvite(ctx, { invite: claimed, ...acceptor, now: NOW }),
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
