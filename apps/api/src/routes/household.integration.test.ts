import { HouseholdResponseSchema, type HouseholdResponse } from '@family-hub/core'
import { listHouseholdIds } from '@family-hub/db'
import { describe, expect, it } from 'vitest'
import { seedTwoHouseholds } from '../isolation/two-households'
import { createTestDb } from '../testing/create-test-db'
import { errorOf } from '../testing/docs-request'
import { seedClaimedFound } from '../testing/seed-claimed-found'
import { send } from '../testing/invite-request'
import { readJson } from '../testing/read-json'
import { createTestApp } from '../testing/test-app'

const db = await createTestDb()
const world = await seedTwoHouseholds(db)
const { app } = createTestApp(db)
const BODY = {
  name: 'Smith home',
  homeTz: 'Australia/Sydney',
  profile: { displayName: 'Ana', colour: '#2967bd' },
}
let counter = 0

function login(): { token: string; sub: string; username: string } {
  counter += 1
  const username = `founder${String(counter)}${String(Date.now())}`
  return { token: `test-token-sub-${username}~${username}`, sub: `sub-${username}`, username }
}

async function read(response: Response | Promise<Response>): Promise<HouseholdResponse> {
  return HouseholdResponseSchema.parse(await readJson(await response))
}

function create(token: string, body: unknown = BODY): Promise<Response> | Response {
  return send(app, 'POST', '/api/household', { token, body })
}

async function founder(overrides = {}): Promise<ReturnType<typeof login>> {
  const who = login()
  await seedClaimedFound(db, who.username, who.sub, overrides)
  return who
}

describe('POST /api/household', () => {
  it('creates household, admin member and profile', async () => {
    const who = await founder()
    const response = await create(who.token)
    expect(response.status).toBe(201)
    const body = await read(response)
    expect(body.household).toMatchObject({
      name: 'Smith home',
      homeTz: 'Australia/Sydney',
      weekStartsOn: 1,
    })
    expect(body.members).toHaveLength(1)
    expect(body.members[0]?.member).toMatchObject({ role: 'admin', userId: who.sub })
    expect(body.members[0]?.profile).toMatchObject({ displayName: 'Ana', colour: '#2967bd' })
    const session = await send(app, 'GET', '/api/session', { token: who.token })
    expect(await readJson(session)).toMatchObject({
      householdId: body.household.id,
      memberId: body.members[0]?.member.id,
      role: 'admin',
    })
  })

  it('answers HOUSEHOLD_EXISTS for a second create by one login', async () => {
    const who = await founder()
    await create(who.token)
    const response = await create(who.token)
    expect(response.status).toBe(409)
    expect((await errorOf(response)).code).toBe('HOUSEHOLD_EXISTS')
  })

  it('lets exactly one of two simultaneous creates win', async () => {
    const who = await founder()
    const responses = await Promise.all([create(who.token), create(who.token)])
    expect(responses.map((r) => r.status).sort()).toEqual([201, 409])
  })

  it('refuses a colour under 3:1 with low_contrast', async () => {
    const who = await founder()
    const response = await create(who.token, {
      ...BODY,
      profile: { displayName: 'Ana', colour: '#f2d94e' },
    })
    expect(response.status).toBe(400)
    const error = await errorOf(response)
    expect(error.code).toBe('VALIDATION_FAILED')
    expect(error.details).toEqual([{ path: 'profile.colour', issue: 'low_contrast' }])
  })

  it('stores the colour it accepts', async () => {
    const who = await founder()
    const response = await create(who.token, {
      ...BODY,
      profile: { displayName: 'Ana', colour: '#a18a0c' },
    })
    expect(response.status).toBe(201)
  })

  it('refuses a login with no claimed found invite', async () => {
    const who = login()
    const response = await create(who.token)
    expect(response.status).toBe(403)
    expect((await errorOf(response)).code).toBe('FORBIDDEN')
  })

  it('refuses a login whose found invite belongs to another sub', async () => {
    const who = login()
    await seedClaimedFound(db, who.username, 'sub-someone-else')
    expect((await create(who.token)).status).toBe(403)
  })

  it('refuses a found invite that is only open', async () => {
    const who = login()
    await seedClaimedFound(db, who.username, who.sub, { claim: false })
    expect((await create(who.token)).status).toBe(403)
  })

  it('refuses to create a household from a found invite past its expiry', async () => {
    const who = await founder({ expiresAt: '2025-12-31T00:00:00.000Z' })
    const response = await create(who.token)
    expect(response.status).toBe(410)
    expect((await errorOf(response)).code).toBe('INVITE_EXPIRED')
  })

  it('answers HOUSEHOLD_EXISTS for a login that joined a household through an invite', async () => {
    const response = await create(world.a.tokens.member ?? '')
    expect(response.status).toBe(409)
    expect((await errorOf(response)).code).toBe('HOUSEHOLD_EXISTS')
  })

  it('lists the created household in the index', async () => {
    const who = await founder()
    const body = await read(await create(who.token))
    expect(await listHouseholdIds(db)).toContain(body.household.id)
  })
})

describe('GET /api/household', () => {
  it('returns only the caller household', async () => {
    const who = await founder()
    const created = await read(await create(who.token))
    const response = await send(app, 'GET', '/api/household', { token: who.token })
    expect(response.status).toBe(200)
    const body = await read(response)
    expect(body.household.id).toBe(created.household.id)
    expect(body.members).toHaveLength(1)
  })

  it('answers FORBIDDEN to a login without a household', async () => {
    const response = await send(app, 'GET', '/api/household', { token: login().token })
    expect(response.status).toBe(403)
    expect((await errorOf(response)).code).toBe('FORBIDDEN')
  })

  it('returns the seeded household to its own member and not the other', async () => {
    const response = await send(app, 'GET', '/api/household', { token: world.a.tokens.admin })
    const body = await read(response)
    expect(body.household.id).toBe(world.a.householdId)
    expect(body.household.id).not.toBe(world.b.householdId)
  })
})
