import { SessionResponseSchema, toHouseholdId, toMemberId } from '@family-hub/core'
import { buildHousehold, buildMember, buildProfile } from '@family-hub/core/testing'
import { seedClaimedFound } from '../testing/seed-claimed-found'
import { createHouseholdWithFirstMember } from '@family-hub/db'
import { describe, expect, it } from 'vitest'
import { newId } from '../testing/new-id'
import { createTestDb } from '../testing/create-test-db'
import { readJson } from '../testing/read-json'
import { CLIENT_ID, createTestApp } from '../testing/test-app'

const db = await createTestDb()
const { app, logs } = createTestApp(db)

async function get(path: string, token?: string): Promise<Response> {
  const headers: Record<string, string> = { 'X-Client-Id': CLIENT_ID }
  if (token !== undefined) headers['Authorization'] = `Bearer ${token}`
  return await app.request(path, { headers })
}

async function seedAdult(userId: string): Promise<{ householdId: string; memberId: string }> {
  const household = buildHousehold({ id: toHouseholdId(newId('hh')) })
  const member = buildMember({ id: toMemberId(newId('mem')), householdId: household.id, userId })
  await createHouseholdWithFirstMember(db, {
    household,
    member,
    profile: buildProfile({ memberId: member.id }),
    invite: await seedClaimedFound(db, `found${userId}`, userId),
  })
  return { householdId: household.id, memberId: member.id }
}

describe('authenticate', () => {
  it('returns UNAUTHENTICATED with no token', async () => {
    const response = await get('/api/session')

    expect(response.status).toBe(401)
    expect(await response.json()).toMatchObject({ error: { code: 'UNAUTHENTICATED' } })
  })

  it('returns TOKEN_EXPIRED for an expired token', async () => {
    const response = await get('/api/session', 'test-token-expired')

    expect(response.status).toBe(401)
    expect(await response.json()).toMatchObject({ error: { code: 'TOKEN_EXPIRED' } })
  })

  it('refuses an ID token', async () => {
    const response = await get('/api/session', 'eyJ.id-token.signature')

    expect(response.status).toBe(401)
    expect(await response.json()).toMatchObject({ error: { code: 'UNAUTHENTICATED' } })
  })

  it('refuses the Device scheme until it is supported', async () => {
    const response = await app.request('/api/session', {
      headers: { 'X-Client-Id': CLIENT_ID, Authorization: `Device fhd_${'A'.repeat(43)}` },
    })

    expect(response.status).toBe(401)
    expect(await response.json()).toMatchObject({ error: { code: 'UNAUTHENTICATED' } })
  })

  it('returns a session with no household for a new login', async () => {
    const response = await get('/api/session', 'test-token-new-login')

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({
      userId: 'new-login',
      householdId: null,
      memberId: null,
      role: null,
      permissions: [],
    })
  })

  it('returns the household, role and permissions for a member', async () => {
    const seeded = await seedAdult('member-login')

    const response = await get('/api/session', 'test-token-member-login')
    const body = await readJson(response)

    expect(response.status).toBe(200)
    expect(body).toMatchObject({
      userId: 'member-login',
      householdId: seeded.householdId,
      memberId: seeded.memberId,
      role: 'adult',
    })
    const session = SessionResponseSchema.parse(body)
    expect(session.permissions).toContain('member:invite')
    expect(session.permissions).toHaveLength(22)
  })

  it('ignores a household id sent in the query or headers', async () => {
    await seedAdult('other-login')
    const other = await seedAdult('target-login')

    const response = await app.request(`/api/session?householdId=${other.householdId}`, {
      headers: {
        'X-Client-Id': CLIENT_ID,
        Authorization: 'Bearer test-token-new-login',
        'X-Household-Id': other.householdId,
      },
    })

    expect(await response.json()).toMatchObject({ householdId: null })
  })

  it('logs the household id and no token', async () => {
    logs.length = 0
    const seeded = await seedAdult('logged-login')

    await get('/api/session', 'test-token-logged-login')

    expect(logs).toHaveLength(1)
    expect(logs[0]).toMatchObject({ householdId: seeded.householdId, route: 'GET /api/session' })
    expect(JSON.stringify(logs)).not.toContain('test-token')
  })

  it('answers 404 in the error shape for an unknown route', async () => {
    const response = await get('/api/nothing', 'test-token-new-login')

    expect(response.status).toBe(404)
    expect(await response.json()).toMatchObject({ error: { code: 'NOT_FOUND' } })
  })
})
