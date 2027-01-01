import { describe, expect, it } from 'vitest'
import {
  claimInvite,
  findFoundInviteByUsername,
  findInviteByToken,
  listCleanupFoundInvites,
  putFoundInvite,
  releaseClaim,
} from '../src/index'
import { createTestTable } from './create-test-table'
import { buildInvite, NOW, newTokenHash } from './invite-fixtures'

const ctx = await createTestTable()

describe('found invites', () => {
  it('finds a found invite by token hash with no household', async () => {
    const invite = buildInvite({ kind: 'found' })
    await putFoundInvite(ctx, null, invite)

    expect(await findInviteByToken(ctx, invite.tokenHash)).toMatchObject({
      kind: 'found',
      householdId: null,
      createdBy: null,
    })
  })

  it('finds a found invite by the claimant username and lists it for cleanup', async () => {
    const invite = buildInvite({ kind: 'found' })
    await putFoundInvite(ctx, null, invite)
    await claimInvite(ctx, invite.householdId, invite, { username: 'founder.one', now: NOW })

    expect(await findFoundInviteByUsername(ctx, 'founder.one')).toMatchObject({
      status: 'claimed',
      claimedUsername: 'founder.one',
    })
    expect((await listCleanupFoundInvites(ctx)).map((item) => item.tokenHash)).toContain(
      invite.tokenHash,
    )

    expect(await releaseClaim(ctx, invite.householdId, invite, NOW)).toBe(true)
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
