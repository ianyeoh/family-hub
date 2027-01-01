import {
  AppError,
  getInviteStatus,
  InvalidEntityIdError,
  inviteRef,
  type Invite,
} from '@family-hub/core'
import { findInviteByToken, getInvite, type DbContext } from '@family-hub/db'
import type { IdentityProvider } from './identity-provider'

const FOUND_PREFIX = 'found/'

async function readNamedInvite(ctx: DbContext, ref: string): Promise<Invite | null> {
  if (ref.startsWith(FOUND_PREFIX)) return findInviteByToken(ctx, ref.slice(FOUND_PREFIX.length))
  const [householdId = '', inviteId = ''] = ref.split('/')
  return getInvite(ctx, householdId, inviteId).catch(ignoreMalformedRef)
}

function ignoreMalformedRef(error: unknown): null {
  if (error instanceof InvalidEntityIdError) return null
  throw error
}

export async function checkLoginInvite(
  ctx: DbContext,
  identity: IdentityProvider,
  invite: Invite,
  username: string,
  now: string,
): Promise<void> {
  const user = await identity.getUser(username)
  const named = user?.inviteRef ?? null
  if (named === null || named === inviteRef(invite)) return
  const other = await readNamedInvite(ctx, named)
  const live = other !== null && ['open', 'claimed'].includes(getInviteStatus(other, now))
  if (live) throw new AppError('INVITE_CONFLICT')
  await identity.deleteUser(username)
  throw new AppError('INVITE_EXPIRED', [{ path: 'invite', issue: 'sign_up_ended' }])
}
