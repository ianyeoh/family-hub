import {
  AppError,
  CreateHouseholdRequestSchema,
  createIdGenerator,
  getInviteStatus,
  toHouseholdId,
  toMemberId,
  type Clock,
  type HouseholdResponse,
  type Session,
} from '@family-hub/core'
import {
  createHouseholdWithFirstMember,
  findFoundInviteByUsername,
  findMembershipByUserId,
  getHousehold,
  listMembersWithProfiles,
  type DbContext,
} from '@family-hub/db'
import { Hono } from 'hono'
import type { AppEnv } from '../app-env'
import { randomUnit } from '../invites/random-unit'
import { readBody } from '../invites/read-body'
import { requirePermission } from '../middleware/require-permission'

interface HouseholdDependencies {
  dbContext: DbContext
  clock: Clock
}

export function householdRoutes(dependencies: HouseholdDependencies): Hono<AppEnv> {
  const { dbContext, clock } = dependencies
  const routes = new Hono<AppEnv>()

  routes.post('/household', async (c) => {
    const session = c.get('session')
    const username = c.get('username')
    if (session === undefined || username === undefined) throw new AppError('UNAUTHENTICATED')
    const body = await readBody(c, CreateHouseholdRequestSchema)
    if (session.householdId !== null) throw new AppError('HOUSEHOLD_EXISTS')
    const now = clock.now()
    const invite = await findFoundInviteByUsername(dbContext, username)
    const spent = invite === null || invite.status === 'used'
    if (spent && (await findMembershipByUserId(dbContext, session.userId)) !== null) {
      throw new AppError('HOUSEHOLD_EXISTS')
    }
    if (invite === null || invite.claimantSub !== session.userId) throw new AppError('FORBIDDEN')
    if (getInviteStatus(invite, now) === 'expired') throw new AppError('INVITE_EXPIRED')
    if (invite.status !== 'claimed') throw new AppError('FORBIDDEN')
    const ids = createIdGenerator(clock, randomUnit)
    const household = {
      id: toHouseholdId(ids.newId('hh')),
      name: body.name,
      homeTz: body.homeTz,
      weekStartsOn: 1 as const,
      createdAt: now,
      deleteRequestedAt: null,
      purgeAt: null,
    }
    const member = {
      id: toMemberId(ids.newId('mem')),
      householdId: household.id,
      userId: session.userId,
      role: 'adult' as const,
      createdAt: now,
      removedAt: null,
    }
    const profile = {
      memberId: member.id,
      displayName: body.profile.displayName,
      colour: body.profile.colour,
      avatarKey: null,
      hasPin: false,
    }
    await createHouseholdWithFirstMember(dbContext, { household, member, profile, invite })
    const created: HouseholdResponse = { household, members: [{ member, profile }] }
    return c.json(created, 201)
  })

  routes.get('/household', requirePermission('household:read'), async (c) => {
    const session: Session | undefined = c.get('session')
    if (session?.householdId === null || session === undefined) throw new AppError('FORBIDDEN')
    const [household, members] = await Promise.all([
      getHousehold(dbContext, session.householdId),
      listMembersWithProfiles(dbContext, session.householdId),
    ])
    if (household === null) throw new AppError('NOT_FOUND')
    const response: HouseholdResponse = { household, members }
    return c.json(response)
  })

  return routes
}
