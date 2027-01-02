import { SessionResponseSchema } from '@family-hub/core'
import { findInviteByToken, putFoundInvite, revokeInvite } from '@family-hub/db'
import { describe, expect, it } from 'vitest'
import { hashInviteToken } from '../invites/invite-secrets'
import { seedTwoHouseholds } from '../isolation/two-households'
import { createTestDb } from '../testing/create-test-db'
import { errorOf } from '../testing/docs-request'
import { createFakeIdentityProvider } from '../testing/fake-identity-provider'
import { NOW, seedOpenInvite, send } from '../testing/invite-request'
import { readJson } from '../testing/read-json'
import { createTestApp } from '../testing/test-app'
import { buildFoundInvite } from '../testing/build-found-invite'

const db = await createTestDb()
const world = await seedTwoHouseholds(db)
const identity = createFakeIdentityProvider()
const { app, logs } = createTestApp(db, { identity })
const adminId = world.a.memberIds.admin ?? ''
const PROFILE = { profile: { displayName: 'Sam', colour: '#a83412' } }

function seed(overrides = {}): ReturnType<typeof seedOpenInvite> {
  return seedOpenInvite(db, world.a.householdId, adminId, overrides)
}

function accept(
  token: string,
  login: string,
  body: unknown = PROFILE,
): Promise<Response> | Response {
  return send(app, 'POST', `/api/invites/${token}/accept`, { token: login, body })
}

async function joined(username: string, overrides = {}): Promise<{ token: string; login: string }> {
  const { token } = await seed(overrides)
  await send(app, 'POST', `/api/invites/${token}/join`, { body: { username } })
  return { token, login: `test-token-sub-${username}~${username}` }
}

describe('POST /api/invites/{token}/accept', () => {
  it('lets the claimant finish and answers the new session', async () => {
    const { token, login } = await joined('claimant1')

    const response = await accept(token, login)

    expect(response.status).toBe(200)
    expect(SessionResponseSchema.parse(await readJson(response))).toMatchObject({
      userId: 'sub-claimant1',
      householdId: world.a.householdId,
      role: 'member',
    })
  })

  it('answers 409 INVITE_CONFLICT for a login that is not the claimant', async () => {
    const { token } = await joined('claimant2')

    const response = await accept(token, 'test-token-stranger')

    expect(response.status).toBe(409)
    expect((await errorOf(response)).code).toBe('INVITE_CONFLICT')
  })

  it('accepts an open invite for a login with no invite attribute', async () => {
    const { token } = await seed()
    identity.users.set('fed.user', { sub: 'fed-1', inviteRef: null, password: '', permanent: true })

    const response = await accept(token, 'test-token-fed-1~fed.user')

    expect(response.status).toBe(200)
  })

  it('answers 410 INVITE_EXPIRED after expiresAt, also for a claimed invite', async () => {
    const { token, login } = await joined('claimant3', { expiresAt: '2026-01-01T00:00:01.000Z' })
    const late = createTestApp(db, { identity, clock: { now: () => '2026-01-02T00:00:00.000Z' } })

    const response = await send(late.app, 'POST', `/api/invites/${token}/accept`, {
      token: login,
      body: PROFILE,
    })

    expect(response.status).toBe(410)
    expect((await errorOf(response)).code).toBe('INVITE_EXPIRED')
  })

  it('answers 409 INVITE_USED for a used and a revoked invite', async () => {
    const { token, login } = await joined('claimant4')
    await accept(token, login)
    const revoked = await seed()
    const found = await findInviteByToken(db, hashInviteToken(revoked.token))
    await revokeInvite(db, world.a.householdId, found?.id ?? '', NOW)

    expect((await errorOf(await accept(token, login))).code).toBe('INVITE_USED')
    expect((await errorOf(await accept(revoked.token, 'test-token-other1'))).code).toBe(
      'INVITE_USED',
    )
  })

  it('answers 409 HOUSEHOLD_EXISTS for a login that has a household', async () => {
    const { token } = await seed()

    const response = await accept(token, world.b.tokens.admin ?? '')

    expect((await errorOf(response)).code).toBe('HOUSEHOLD_EXISTS')
  })

  it('answers 404 INVITE_NOT_FOUND for a malformed and an unknown token', async () => {
    expect((await errorOf(await accept('short', 'test-token-x1'))).code).toBe('INVITE_NOT_FOUND')
    const unknown = 'A'.repeat(43)
    expect((await errorOf(await accept(unknown, 'test-token-x1'))).code).toBe('INVITE_NOT_FOUND')
  })

  it('refuses an invite of kind found with 409 INVITE_KIND and writes nothing', async () => {
    const { token, invite } = buildFoundInvite()
    await putFoundInvite(db, null, invite)

    const response = await accept(token, 'test-token-founder1')

    expect((await errorOf(response)).code).toBe('INVITE_KIND')
    expect((await findInviteByToken(db, invite.tokenHash))?.status).toBe('open')
  })

  it('requires a valid profile and a bearer token', async () => {
    const { token, login } = await joined('claimant5')

    expect((await accept(token, login, { profile: { displayName: '' } })).status).toBe(400)
    expect(
      (await send(app, 'POST', `/api/invites/${token}/accept`, { body: PROFILE })).status,
    ).toBe(401)
  })

  it('reads custom:inviteId through the username claim', async () => {
    const { token, login } = await joined('claimant6')
    identity.calls.length = 0

    await accept(token, login)

    expect(identity.calls).toContain('get')
  })

  it('deletes the orphan login of a dead earlier invite and answers INVITE_EXPIRED', async () => {
    const dead = await seed()
    const deadInvite = await findInviteByToken(db, hashInviteToken(dead.token))
    await revokeInvite(db, world.a.householdId, deadInvite?.id ?? '', NOW)
    const { token } = await seed()
    identity.users.set('orphan.one', {
      sub: 'orphan-1',
      inviteRef: `${world.a.householdId}/${deadInvite?.id ?? ''}`,
      password: '',
      permanent: true,
    })

    const response = await accept(token, 'test-token-orphan-1~orphan.one')

    expect(response.status).toBe(410)
    expect(await errorOf(response)).toMatchObject({ code: 'INVITE_EXPIRED' })
    expect(identity.users.has('orphan.one')).toBe(false)
  })

  it('answers INVITE_CONFLICT when the earlier invite of the login is live', async () => {
    const other = await seedOpenInvite(db, world.b.householdId, world.b.memberIds.admin ?? '')
    const { token } = await seed()
    identity.users.set('live.one', {
      sub: 'live-1',
      inviteRef: `${world.b.householdId}/${other.invite.id}`,
      password: '',
      permanent: true,
    })

    const response = await accept(token, 'test-token-live-1~live.one')

    expect(response.status).toBe(409)
    expect((await errorOf(response)).code).toBe('INVITE_CONFLICT')
    expect(identity.users.has('live.one')).toBe(true)
  })

  it('never logs the token', async () => {
    const { token, login } = await joined('claimant7')
    logs.length = 0

    await accept(token, login)

    expect(JSON.stringify(logs)).not.toContain(token)
    expect(JSON.stringify(logs)).toContain('/api/invites/:token/accept')
  })
})
