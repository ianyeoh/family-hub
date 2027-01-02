import { SessionResponseSchema, toHouseholdId, toMemberId } from '@family-hub/core'
import { buildHousehold, buildMember, buildProfile } from '@family-hub/core/testing'
import { UpdateCommand } from '@aws-sdk/lib-dynamodb'
import { createHouseholdWithFirstMember, memberKey } from '@family-hub/db'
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

async function seedAdmin(userId: string): Promise<{ householdId: string; memberId: string }> {
  const household = buildHousehold({ id: toHouseholdId(newId('hh')) })
  const member = buildMember({ id: toMemberId(newId('mem')), householdId: household.id, userId })
  await createHouseholdWithFirstMember(db, {
    household,
    member,
    profile: buildProfile({ memberId: member.id }),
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
    const seeded = await seedAdmin('member-login')

    const response = await get('/api/session', 'test-token-member-login')
    const body = await readJson(response)

    expect(response.status).toBe(200)
    expect(body).toMatchObject({
      userId: 'member-login',
      householdId: seeded.householdId,
      memberId: seeded.memberId,
      role: 'admin',
    })
    const session = SessionResponseSchema.parse(body)
    expect(session.permissions).toContain('member:invite')
    expect(session.permissions).toHaveLength(21)
  })

  it('ignores a household id sent in the query or headers', async () => {
    await seedAdmin('other-login')
    const other = await seedAdmin('target-login')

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
    const seeded = await seedAdmin('logged-login')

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

  async function storeRole(householdId: string, memberId: string, role: string): Promise<void> {
    await db.client.send(
      new UpdateCommand({
        TableName: db.tableName,
        Key: memberKey(householdId, memberId),
        UpdateExpression: 'SET #r = :role',
        ExpressionAttributeNames: { '#r': 'role' },
        ExpressionAttributeValues: { ':role': role },
      }),
    )
  }

  it.each(['adult', 'child'])(
    'answers 403 FORBIDDEN for the retired stored role %s, gives no permissions and logs the member id only',
    async (stored) => {
      logs.length = 0
      const seeded = await seedAdmin(`retired-${stored}`)
      await storeRole(seeded.householdId, seeded.memberId, stored)

      const response = await get('/api/session', `test-token-retired-${stored}`)
      const body = JSON.stringify(await response.json())

      expect(response.status).toBe(403)
      expect(body).toContain('FORBIDDEN')
      expect(body).not.toContain('permissions')
      expect(logs).toHaveLength(1)
      expect(JSON.stringify(logs[0])).toContain(seeded.memberId)
      expect(JSON.stringify(logs[0])).not.toContain(stored)
    },
  )

  it('answers 403 FORBIDDEN for a stored role it does not know and logs the member id only', async () => {
    logs.length = 0
    const seeded = await seedAdmin('retired-login')
    await storeRole(seeded.householdId, seeded.memberId, 'guest')

    const response = await get('/api/session', 'test-token-retired-login')

    expect(response.status).toBe(403)
    expect(await response.json()).toMatchObject({ error: { code: 'FORBIDDEN' } })
    expect(logs).toHaveLength(1)
    expect(JSON.stringify(logs[0])).toContain(seeded.memberId)
    expect(JSON.stringify(logs[0])).not.toContain('guest')
  })

  it('gives a member every permission except the administration ones', async () => {
    const seeded = await seedAdmin('plain-member')
    await storeRole(seeded.householdId, seeded.memberId, 'member')

    const session = SessionResponseSchema.parse(
      await readJson(await get('/api/session', 'test-token-plain-member')),
    )

    expect(session.role).toBe('member')
    expect(session.permissions).toContain('event:edit')
    expect(session.permissions).not.toContain('member:invite')
  })
})
