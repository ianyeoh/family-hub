import { InvitePreviewResponseSchema, InviteResponseSchema } from '@family-hub/core'
import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { seedTwoHouseholds } from '../isolation/two-households'
import { buildFoundInvite } from '../testing/build-found-invite'
import { createTestDb } from '../testing/create-test-db'
import { errorOf } from '../testing/docs-request'
import { createFakeIdentityProvider } from '../testing/fake-identity-provider'
import { send } from '../testing/invite-request'
import { readJson } from '../testing/read-json'
import { createTestApp } from '../testing/test-app'
import { putFoundInvite } from '@family-hub/db'

const db = await createTestDb()
const world = await seedTwoHouseholds(db)
const identity = createFakeIdentityProvider()
const { app, logs } = createTestApp(db, { identity })
const admin = world.a.tokens.admin

async function create(body?: unknown): Promise<{ token: string; inviteId: string; url: string }> {
  const response = await send(app, 'POST', '/api/invites', {
    token: admin,
    ...(body === undefined ? {} : { body }),
  })
  expect(response.status).toBe(200)
  const parsed = InviteResponseSchema.parse(await readJson(response))
  return { token: parsed.url.split('/join/')[1] ?? '', inviteId: parsed.inviteId, url: parsed.url }
}

const RecordSchema = z.record(z.string(), z.unknown())

async function previewOf(token: string): Promise<Record<string, unknown>> {
  const response = await send(app, 'GET', `/api/invites/${token}`)
  return RecordSchema.parse(await readJson(response))
}

describe('POST /api/invites', () => {
  it('creates an invite expiring in 72 hours by default and answers the link', async () => {
    const { token, url } = await create()

    expect(url).toBe(`/join/${token}`)
    expect(token).toHaveLength(43)
    expect(await previewOf(token)).toMatchObject({
      kind: 'member',
      status: 'open',
      expiresAt: '2026-01-04T00:00:00.000Z',
    })
  })

  it('refuses expiresInHours outside 1 to 168', async () => {
    for (const expiresInHours of [0, 169]) {
      const response = await send(app, 'POST', '/api/invites', {
        token: admin,
        body: { expiresInHours },
      })
      expect(response.status).toBe(400)
    }
  })

  it('denies a member and a stored role the server does not know with 403', async () => {
    for (const token of [world.a.tokens.member, world.retiredToken]) {
      const response = await send(app, 'POST', '/api/invites', { token })
      expect(response.status).toBe(403)
    }
  })

  it('revokes the earlier open invite when a new one is created', async () => {
    const first = await create()
    await create({ expiresInHours: 1 })

    expect((await previewOf(first.token))['status']).toBe('revoked')
  })

  it('a new invite revokes a claimed invite and deletes the unjoined login', async () => {
    const first = await create()
    await send(app, 'POST', `/api/invites/${first.token}/join`, { body: { username: 'claim.one' } })
    expect(identity.users.has('claim.one')).toBe(true)

    await create()

    expect(identity.users.has('claim.one')).toBe(false)
    const stale = await send(app, 'POST', `/api/invites/${first.token}/accept`, {
      token: 'test-token-sub-claim_one~claim.one',
      body: { profile: { displayName: 'Sam', colour: '#a83412' } },
    })
    expect((await errorOf(stale)).code).toBe('INVITE_USED')
  })

  it('logs no token and no full link', async () => {
    logs.length = 0

    const { token, url } = await create()

    expect(JSON.stringify(logs)).not.toContain(token)
    expect(JSON.stringify(logs)).not.toContain(url)
  })
})

describe('GET /api/invites/{token}', () => {
  it('answers the same four fields for every caller and status', async () => {
    const { token } = await create()

    const anonymous = await send(app, 'GET', `/api/invites/${token}`)
    const other = await send(app, 'GET', `/api/invites/${token}`, { token: world.b.tokens.admin })

    const parsed = InvitePreviewResponseSchema.parse(await readJson(anonymous))
    expect(Object.keys(parsed).sort()).toEqual(['expiresAt', 'householdName', 'kind', 'status'])
    expect(await readJson(other)).toEqual(parsed)
  })

  it('answers claimed without a username', async () => {
    const { token } = await create()
    await send(app, 'POST', `/api/invites/${token}/join`, { body: { username: 'claim.two' } })

    const body = await previewOf(token)

    expect(body['status']).toBe('claimed')
    expect(JSON.stringify(body)).not.toContain('claim.two')
  })

  it('answers expired for an invite past expiresAt', async () => {
    const { token } = await create({ expiresInHours: 1 })
    const late = createTestApp(db, { identity, clock: { now: () => '2026-01-02T00:00:00.000Z' } })

    const response = await send(late.app, 'GET', `/api/invites/${token}`)

    expect(RecordSchema.parse(await readJson(response))['status']).toBe('expired')
  })

  it('returns kind found and no household name for a found invite', async () => {
    const { token, invite } = buildFoundInvite()
    await putFoundInvite(db, null, invite)

    expect(await previewOf(token)).toMatchObject({ kind: 'found', householdName: null })
  })

  it('answers 404 INVITE_NOT_FOUND for a malformed and an unknown token', async () => {
    for (const token of ['short', 'B'.repeat(43)]) {
      const response = await send(app, 'GET', `/api/invites/${token}`)
      expect(response.status).toBe(404)
      expect((await errorOf(response)).code).toBe('INVITE_NOT_FOUND')
    }
  })
})
