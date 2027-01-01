import {
  AppError,
  JoinInviteRequestSchema,
  checkUsername,
  getInviteStatus,
  inviteRef,
  type Clock,
  type JoinInviteResponse,
} from '@family-hub/core'
import {
  claimInvite,
  confirmClaim,
  countJoinCall,
  releaseClaim,
  type DbContext,
} from '@family-hub/db'
import { Hono } from 'hono'
import type { AppEnv } from '../app-env'
import { UsernameTakenError, type IdentityProvider } from '../invites/identity-provider'
import { newTemporaryPassword } from '../invites/invite-secrets'
import { loadInvite } from '../invites/load-invite'
import { readBody } from '../invites/read-body'

interface JoinDependencies {
  dbContext: DbContext
  clock: Clock
  identity: IdentityProvider
}

export function inviteJoinRoutes(dependencies: JoinDependencies): Hono<AppEnv> {
  const { dbContext, clock, identity } = dependencies
  const routes = new Hono<AppEnv>()
  routes.post('/invites/:token/join', async (c) => {
    const invite = await loadInvite(dbContext, c.req.param('token'))
    const now = clock.now()
    await countJoinCall(dbContext, invite.householdId, invite, now)
    const { username: given } = await readBody(c, JoinInviteRequestSchema)
    const problem = checkUsername(given)
    if (problem !== null) {
      throw new AppError('VALIDATION_FAILED', [{ path: 'username', issue: problem }])
    }
    if (invite.status === 'used' || invite.status === 'revoked') throw new AppError('INVITE_USED')
    const status = getInviteStatus(invite, now)
    if (status === 'expired') throw new AppError('INVITE_EXPIRED')
    if (status === 'claimed') throw new AppError('INVITE_USED')
    const username = given.toLowerCase()
    await claimInvite(dbContext, invite.householdId, invite, { username, now })
    const password = newTemporaryPassword()
    let sub: string
    try {
      sub = await identity.createUser({ username, password, inviteRef: inviteRef(invite) })
    } catch (error) {
      await releaseClaim(dbContext, invite.householdId, invite, now)
      if (error instanceof UsernameTakenError) {
        throw new AppError('VALIDATION_FAILED', [{ path: 'username', issue: 'username_taken' }])
      }
      throw error
    }
    try {
      await identity.setPermanentPassword(username, password)
    } catch (error) {
      await identity.deleteUser(username)
      await releaseClaim(dbContext, invite.householdId, invite, now)
      throw error
    }
    const confirmed = await confirmClaim(dbContext, invite.householdId, invite, {
      claimedAt: now,
      sub,
    })
    if (!confirmed) {
      await identity.deleteUser(username)
      throw new AppError('INVITE_USED')
    }
    const body: JoinInviteResponse = { temporaryPassword: password }
    c.header('Cache-Control', 'no-store')
    return c.json(body)
  })
  return routes
}
