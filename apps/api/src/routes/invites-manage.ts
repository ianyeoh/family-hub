import {
  AppError,
  CreateInviteRequestSchema,
  createIdGenerator,
  isInviteId,
  toHouseholdId,
  toInviteId,
  toMemberId,
  type Clock,
  type Invite,
  type InviteResponse,
} from '@family-hub/core'
import { createInvite, revokeInvite, type DbContext } from '@family-hub/db'
import { Hono, type Context } from 'hono'
import type { AppEnv } from '../app-env'
import { finishRevokedClaim } from '../invites/finish-revoked-claim'
import type { IdentityProvider } from '../invites/identity-provider'
import { hashInviteToken, newInviteToken } from '../invites/invite-secrets'
import { readBody } from '../invites/read-body'
import { requirePermission } from '../middleware/require-permission'

interface ManageDependencies {
  dbContext: DbContext
  clock: Clock
  identity: IdentityProvider
  webOrigin: string
}

const MILLISECONDS_PER_HOUR = 3_600_000
const RANDOM_RANGE = 2 ** 32

function randomUnit(): number {
  return (crypto.getRandomValues(new Uint32Array(1))[0] ?? 0) / RANDOM_RANGE
}

function householdOf(c: Context<AppEnv>): { householdId: string; memberId: string } {
  const session = c.get('session')
  if (session?.householdId == null || session.memberId === null) throw new AppError('FORBIDDEN')
  return { householdId: session.householdId, memberId: session.memberId }
}

export function inviteManageRoutes(dependencies: ManageDependencies): Hono<AppEnv> {
  const { dbContext, clock, identity, webOrigin } = dependencies
  const routes = new Hono<AppEnv>()

  async function finish(c: Context<AppEnv>, claim: Invite | null): Promise<void> {
    if (!(await finishRevokedClaim(dbContext, identity, claim))) {
      c.set('errorCause', 'revoked claim cleanup failed')
    }
  }

  routes.post('/invites', requirePermission('member:invite'), async (c) => {
    const { householdId, memberId } = householdOf(c)
    const { expiresInHours } = await readBody(c, CreateInviteRequestSchema, true)
    const now = clock.now()
    const token = newInviteToken()
    const invite: Invite = {
      id: toInviteId(createIdGenerator(clock, randomUnit).newId('inv')),
      kind: 'member',
      householdId: toHouseholdId(householdId),
      tokenHash: hashInviteToken(token),
      status: 'open',
      expiresAt: new Date(Date.parse(now) + expiresInHours * MILLISECONDS_PER_HOUR).toISOString(),
      createdBy: toMemberId(memberId),
      createdAt: now,
      claimedUsername: null,
      claimantSub: null,
      claimPending: false,
      claimedAt: null,
      usedBy: null,
    }
    const { revokedClaim } = await createInvite(dbContext, householdId, { invite, now })
    await finish(c, revokedClaim)
    const body: InviteResponse = {
      inviteId: invite.id,
      url: `${webOrigin}/join/${token}`,
      expiresAt: invite.expiresAt,
    }
    c.header('Cache-Control', 'no-store')
    return c.json(body)
  })

  routes.delete('/invites/:inviteId', requirePermission('member:invite'), async (c) => {
    const { householdId } = householdOf(c)
    const inviteId = c.req.param('inviteId')
    if (!isInviteId(inviteId)) throw new AppError('INVITE_NOT_FOUND')
    const { revokedClaim } = await revokeInvite(dbContext, householdId, inviteId, clock.now())
    await finish(c, revokedClaim)
    return c.body(null, 204)
  })
  return routes
}
