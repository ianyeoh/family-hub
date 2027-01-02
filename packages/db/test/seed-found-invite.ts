import { randomBytes } from 'node:crypto'
import { createIdGenerator, toInviteId, type Invite } from '@family-hub/core'
import { claimInvite, confirmClaim, putFoundInvite, type DbContext } from '../src/index'

const NOW = '2026-01-01T12:00:00.000Z'
const LATER = '2026-01-02T12:00:00.000Z'
const generator = createIdGenerator({ now: () => NOW }, Math.random)

export async function seedClaimedFoundInvite(
  ctx: DbContext,
  sub: string,
  overrides: Partial<Invite> = {},
): Promise<Invite> {
  const invite: Invite = {
    id: toInviteId(generator.newId('inv')),
    kind: 'found',
    householdId: null,
    tokenHash: randomBytes(32).toString('hex'),
    status: 'open',
    expiresAt: LATER,
    createdBy: null,
    createdAt: NOW,
    claimedUsername: null,
    claimantSub: null,
    claimPending: false,
    claimedAt: null,
    usedBy: null,
    ...overrides,
  }
  await putFoundInvite(ctx, null, invite)
  await claimInvite(ctx, null, invite, { username: `u${randomBytes(6).toString('hex')}`, now: NOW })
  await confirmClaim(ctx, null, invite, { claimedAt: NOW, sub })
  return { ...invite, status: 'claimed', claimedAt: NOW, claimantSub: sub }
}
