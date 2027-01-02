import { InviteResponseSchema } from '@family-hub/core'
import { findInviteByToken, listCleanupMemberInvites } from '@family-hub/db'
import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { hashInviteToken } from '../invites/invite-secrets'
import { seedTwoHouseholds } from '../isolation/two-households'
import { createTestDb } from '../testing/create-test-db'
import { errorOf } from '../testing/docs-request'
import { createFakeIdentityProvider } from '../testing/fake-identity-provider'
import { send } from '../testing/invite-request'
import { readJson } from '../testing/read-json'
import { createTestApp } from '../testing/test-app'

const db = await createTestDb()
const world = await seedTwoHouseholds(db)
const identity = createFakeIdentityProvider()
const { app } = createTestApp(db, { identity })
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

describe('DELETE /api/invites/{inviteId}', () => {
  it('cancels an open invite', async () => {
    const { token, inviteId } = await create()

    const response = await send(app, 'DELETE', `/api/invites/${inviteId}`, { token: admin })

    expect(response.status).toBe(204)
    expect((await previewOf(token))['status']).toBe('revoked')
  })

  it('cancels a claimed invite and deletes the unjoined login', async () => {
    const { token, inviteId } = await create()
    await send(app, 'POST', `/api/invites/${token}/join`, { body: { username: 'claim.three' } })

    const response = await send(app, 'DELETE', `/api/invites/${inviteId}`, { token: admin })

    expect(response.status).toBe(204)
    expect(identity.users.has('claim.three')).toBe(false)
    const stored = await findInviteByToken(db, hashInviteToken(token))
    expect(stored?.status).toBe('revoked')
  })

  it('succeeds when the login of the claim does not exist', async () => {
    const { token, inviteId } = await create()
    await send(app, 'POST', `/api/invites/${token}/join`, { body: { username: 'claim.four' } })
    identity.users.delete('claim.four')

    const response = await send(app, 'DELETE', `/api/invites/${inviteId}`, { token: admin })

    expect(response.status).toBe(204)
  })

  it('answers 204 and keeps the invite in cleanup when the login delete fails', async () => {
    const { token, inviteId } = await create()
    await send(app, 'POST', `/api/invites/${token}/join`, { body: { username: 'claim.five' } })
    identity.failNext.delete = true

    const response = await send(app, 'DELETE', `/api/invites/${inviteId}`, { token: admin })
    identity.failNext = {}

    expect(response.status).toBe(204)
    const pending = await listCleanupMemberInvites(db, world.a.householdId)
    expect(pending.map((item) => item.claimedUsername)).toContain('claim.five')
  })

  it('is idempotent for a revoked invite and answers 204', async () => {
    const { inviteId } = await create()
    await send(app, 'DELETE', `/api/invites/${inviteId}`, { token: admin })

    const again = await send(app, 'DELETE', `/api/invites/${inviteId}`, { token: admin })

    expect(again.status).toBe(204)
  })

  it('answers 409 INVITE_USED for a used invite and writes nothing', async () => {
    const { token, inviteId } = await create()
    await send(app, 'POST', `/api/invites/${token}/join`, { body: { username: 'claim.six' } })
    await send(app, 'POST', `/api/invites/${token}/accept`, {
      token: 'test-token-sub-claim_six~claim.six',
      body: { profile: { displayName: 'Sam', colour: '#a83412' } },
    })

    const response = await send(app, 'DELETE', `/api/invites/${inviteId}`, { token: admin })

    expect((await errorOf(response)).code).toBe('INVITE_USED')
    expect((await findInviteByToken(db, hashInviteToken(token)))?.status).toBe('used')
  })

  it('answers 404 INVITE_NOT_FOUND for another household and a malformed id', async () => {
    const { inviteId } = await create()

    const foreign = await send(app, 'DELETE', `/api/invites/${inviteId}`, {
      token: world.b.tokens.admin,
    })
    const malformed = await send(app, 'DELETE', '/api/invites/nope', { token: admin })

    expect((await errorOf(foreign)).code).toBe('INVITE_NOT_FOUND')
    expect((await errorOf(malformed)).code).toBe('INVITE_NOT_FOUND')
  })

  it('denies a role without member:invite with 403', async () => {
    const { inviteId } = await create()

    const response = await send(app, 'DELETE', `/api/invites/${inviteId}`, {
      token: world.a.tokens.member,
    })

    expect(response.status).toBe(403)
  })

  it('keeps a login whose sub or custom:inviteId does not match the claim', async () => {
    for (const [index, change] of [{ sub: 'someone-else' }, { inviteRef: 'hh/other' }].entries()) {
      const { token, inviteId } = await create()
      const username = `keep.login${String(index)}`
      await send(app, 'POST', `/api/invites/${token}/join`, { body: { username } })
      const user = identity.users.get(username)
      if (user !== undefined) identity.users.set(username, { ...user, ...change })

      const response = await send(app, 'DELETE', `/api/invites/${inviteId}`, { token: admin })

      expect(response.status).toBe(204)
      expect(identity.users.has(username)).toBe(true)
    }
  })

  it('answers 404 for a malformed token without reading the table', async () => {
    const offline = createTestApp()

    const preview = await send(offline.app, 'GET', '/api/invites/short')
    const joined = await send(offline.app, 'POST', '/api/invites/short/join', {
      body: { username: 'abc' },
    })

    expect(preview.status).toBe(404)
    expect(joined.status).toBe(404)
  })
})
