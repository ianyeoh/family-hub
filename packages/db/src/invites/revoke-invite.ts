import { TransactWriteCommand } from '@aws-sdk/lib-dynamodb'
import { AppError, isInviteExpired, type Invite } from '@family-hub/core'
import type { DbContext } from '../client/db-context'
import { cancelledReasons } from './cancellation'
import { clearLiveIfNames, liveClearItem, readLiveInvite } from './live-invite'
import { getInvite } from './read-invite'
import { revokeItems } from './revoke-items'

const ATTEMPTS = 2

export interface RevokeResult {
  revokedClaim: Invite | null
}

async function attempt(
  ctx: DbContext,
  householdId: string,
  inviteId: string,
  now: string,
): Promise<RevokeResult | null> {
  const invite = await getInvite(ctx, householdId, inviteId)
  if (invite === null) throw new AppError('INVITE_NOT_FOUND')
  if (invite.status === 'used') throw new AppError('INVITE_USED')
  if (invite.status === 'revoked') return { revokedClaim: null }
  if (isInviteExpired(invite.expiresAt, now)) {
    await clearLiveIfNames(ctx, householdId, inviteId)
    return { revokedClaim: null }
  }
  const live = await readLiveInvite(ctx, householdId)
  const clear = live?.inviteId === inviteId ? [liveClearItem(ctx, householdId, inviteId)] : []
  const written = await ctx.client
    .send(new TransactWriteCommand({ TransactItems: [...revokeItems(ctx, invite, now), ...clear] }))
    .then(() => true)
    .catch((error: unknown) => {
      if (cancelledReasons(error) === null) throw error
      return false
    })
  return written ? { revokedClaim: invite.status === 'claimed' ? invite : null } : null
}

export async function revokeInvite(
  ctx: DbContext,
  householdId: string,
  inviteId: string,
  now: string,
): Promise<RevokeResult> {
  for (let index = 0; index < ATTEMPTS; index += 1) {
    const result = await attempt(ctx, householdId, inviteId, now)
    if (result !== null) return result
  }
  throw new AppError('INVITE_CONFLICT')
}
