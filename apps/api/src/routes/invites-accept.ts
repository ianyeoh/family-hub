import {
  AcceptInviteRequestSchema,
  AppError,
  createIdGenerator,
  getInviteStatus,
  permissionsForRole,
  toHouseholdId,
  toMemberId,
  type Clock,
  type Invite,
  type SessionResponse,
} from '@family-hub/core'
import { acceptInvite, type DbContext } from '@family-hub/db'
import { Hono, type Context } from 'hono'
import type { AppEnv } from '../app-env'
import { checkLoginInvite } from '../invites/check-login-invite'
import type { IdentityProvider } from '../invites/identity-provider'
import { loadInvite } from '../invites/load-invite'
import { readBody } from '../invites/read-body'

interface AcceptDependencies {
  dbContext: DbContext
  clock: Clock
  identity: IdentityProvider
}

const ATTEMPTS = 3
const RANDOM_RANGE = 2 ** 32

function randomUnit(): number {
  return (crypto.getRandomValues(new Uint32Array(1))[0] ?? 0) / RANDOM_RANGE
}

function checkInvite(invite: Invite, now: string): void {
  if (invite.kind === 'found') throw new AppError('INVITE_KIND')
  if (invite.status === 'used' || invite.status === 'revoked') throw new AppError('INVITE_USED')
  if (getInviteStatus(invite, now) === 'expired') throw new AppError('INVITE_EXPIRED')
}

export function inviteAcceptRoutes(dependencies: AcceptDependencies): Hono<AppEnv> {
  const { dbContext, clock, identity } = dependencies
  const routes = new Hono<AppEnv>()

  async function attempt(
    c: Context<AppEnv>,
    sub: string,
    username: string,
  ): Promise<SessionResponse | null> {
    const session = c.get('session')
    const now = clock.now()
    const invite = await loadInvite(dbContext, c.req.param('token') ?? '')
    checkInvite(invite, now)
    if (session?.householdId !== null) throw new AppError('HOUSEHOLD_EXISTS')
    if (invite.status === 'claimed' && invite.claimantSub !== sub) {
      throw new AppError('INVITE_CONFLICT')
    }
    await checkLoginInvite(dbContext, identity, invite, username, now)
    const { profile } = await readBody(c, AcceptInviteRequestSchema)
    const householdId = toHouseholdId(invite.householdId ?? '')
    const memberId = toMemberId(createIdGenerator(clock, randomUnit).newId('mem'))
    const accepted = await acceptInvite(dbContext, householdId, {
      invite,
      sub,
      now,
      member: {
        id: memberId,
        householdId,
        userId: sub,
        role: 'member',
        createdAt: now,
        removedAt: null,
      },
      profile: {
        memberId,
        displayName: profile.displayName,
        colour: profile.colour,
        avatarKey: null,
        hasPin: false,
      },
    })
    return accepted
      ? {
          userId: sub,
          householdId,
          memberId,
          role: 'member',
          permissions: permissionsForRole('member'),
        }
      : null
  }

  routes.post('/invites/:token/accept', async (c) => {
    const session = c.get('session')
    const username = c.get('username')
    if (session === undefined || username === undefined) throw new AppError('UNAUTHENTICATED')
    for (let index = 0; index < ATTEMPTS; index += 1) {
      const result = await attempt(c, session.userId, username)
      if (result !== null) return c.json(result)
    }
    throw new AppError('INVITE_CONFLICT')
  })
  return routes
}
