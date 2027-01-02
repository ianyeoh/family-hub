import type { Invite } from '@family-hub/core'
import { claimInvite, confirmClaim, putFoundInvite, type DbContext } from '@family-hub/db'
import { buildFoundInvite } from './build-found-invite'
import { NOW } from './invite-request'

export async function seedClaimedFound(
  db: DbContext,
  username: string,
  sub: string,
  options: { expiresAt?: string; claim?: boolean } = {},
): Promise<Invite> {
  const { invite } = buildFoundInvite()
  const seeded = {
    ...invite,
    ...(options.expiresAt === undefined ? {} : { expiresAt: options.expiresAt }),
  }
  await putFoundInvite(db, null, seeded)
  if (options.claim === false) return seeded
  await claimInvite(db, null, seeded, { username, now: NOW })
  await confirmClaim(db, null, seeded, { claimedAt: NOW, sub })
  return {
    ...seeded,
    status: 'claimed',
    claimedUsername: username,
    claimantSub: sub,
    claimedAt: NOW,
  }
}
