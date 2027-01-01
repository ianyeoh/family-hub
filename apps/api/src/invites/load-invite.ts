import { AppError, isInviteToken, type Invite } from '@family-hub/core'
import { findInviteByToken, type DbContext } from '@family-hub/db'
import { hashInviteToken } from './invite-secrets'

export async function loadInvite(ctx: DbContext, token: string): Promise<Invite> {
  if (!isInviteToken(token)) throw new AppError('INVITE_NOT_FOUND')
  const invite = await findInviteByToken(ctx, hashInviteToken(token))
  if (invite === null) throw new AppError('INVITE_NOT_FOUND')
  return invite
}
