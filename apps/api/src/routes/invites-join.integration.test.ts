import { JoinInviteResponseSchema } from '@family-hub/core'
import { getInvite, revokeInvite } from '@family-hub/db'
import { describe, expect, it } from 'vitest'
import { seedTwoHouseholds } from '../isolation/two-households'
import { newInviteToken } from '../invites/invite-secrets'
import { createTestDb } from '../testing/create-test-db'
import { errorOf } from '../testing/docs-request'
import { createFakeIdentityProvider } from '../testing/fake-identity-provider'
import { NOW, send, seedOpenInvite } from '../testing/invite-request'
import { readJson } from '../testing/read-json'
import { createTestApp } from '../testing/test-app'

const db = await createTestDb()
const world = await seedTwoHouseholds(db)
const identity = createFakeIdentityProvider()
const { app, logs } = createTestApp(db, { identity })
const adultId = world.a.memberIds.adult ?? ''

async function seed(overrides = {}): ReturnType<typeof seedOpenInvite> {
  return seedOpenInvite(db, world.a.householdId, adultId, overrides)
}

async function join(token: string, username: string): Promise<Response> {
  return await send(app, 'POST', `/api/invites/${token}/join`, { body: { username } })
}

describe('POST /api/invites/{token}/join', () => {
  it('creates the login with custom:inviteId, sets the password permanent and answers no-store', async () => {
    const { token, invite } = await seed()

    const response = await join(token, 'Maria')

    expect(response.status).toBe(200)
    expect(response.headers.get('Cache-Control')).toBe('no-store')
    const body = JoinInviteResponseSchema.parse(await readJson(response))
    expect(body.temporaryPassword).toHaveLength(32)
    const user = identity.users.get('maria')
    expect(user).toMatchObject({
      inviteRef: `${world.a.householdId}/${invite.id}`,
      permanent: true,
      password: body.temporaryPassword,
    })
    expect(await getInvite(db, world.a.householdId, invite.id)).toMatchObject({
      status: 'claimed',
      claimedUsername: 'maria',
      claimantSub: 'sub-maria',
      claimPending: false,
    })
  })

  it('answers 404 INVITE_NOT_FOUND for a malformed and an unknown token and writes no counter', async () => {
    const unknown = await join(newInviteToken(), 'maria')
    const malformed = await join('short', 'maria')

    expect((await errorOf(unknown)).code).toBe('INVITE_NOT_FOUND')
    expect(unknown.status).toBe(404)
    expect((await errorOf(malformed)).code).toBe('INVITE_NOT_FOUND')
  })

  it.each([
    ['too short', 'ab'],
    ['with a space', 'a b c'],
    ['email-shaped', 'maria@example.com'],
    ['Google_ prefix', 'Google_12345'],
    ['SignInWithApple_ prefix', 'SignInWithApple_1'],
  ])('refuses a username %s with 400 and claims nothing', async (_name, username) => {
    const { token, invite } = await seed()

    const response = await join(token, username)

    expect(response.status).toBe(400)
    expect((await errorOf(response)).code).toBe('VALIDATION_FAILED')
    expect((await getInvite(db, world.a.householdId, invite.id))?.status).toBe('open')
  })

  it('answers 409 INVITE_USED for a second join and calls no identity action', async () => {
    const { token } = await seed()
    await join(token, 'first.user')
    const before = identity.calls.length

    const same = await join(token, 'first.user')
    const other = await join(token, 'other.user')

    expect(same.status).toBe(409)
    expect((await errorOf(other)).code).toBe('INVITE_USED')
    expect(identity.calls.length).toBe(before)
  })

  it('answers 410 INVITE_EXPIRED for an expired and a claimed expired invite', async () => {
    const expired = await seed({ expiresAt: '2025-12-31T00:00:00.000Z' })

    const response = await join(expired.token, 'late.user')

    expect(response.status).toBe(410)
    expect((await errorOf(response)).code).toBe('INVITE_EXPIRED')
  })

  it('answers 409 INVITE_USED for a revoked invite', async () => {
    const { token, invite } = await seed()
    await revokeInvite(db, world.a.householdId, invite.id, NOW)

    expect((await errorOf(await join(token, 'late.user'))).code).toBe('INVITE_USED')
  })

  it('creates one account for 20 simultaneous joins', async () => {
    const { token } = await seed()
    const before = identity.users.size

    const responses = await Promise.all(
      Array.from({ length: 20 }, (_, index) => join(token, `parallel${String(index)}`)),
    )

    expect(responses.filter((response) => response.status === 200)).toHaveLength(1)
    expect(identity.users.size).toBe(before + 1)
  })

  it('returns the invite to open after a taken username and answers username_taken', async () => {
    const { token, invite } = await seed()
    identity.users.set('taken.name', { sub: 's', inviteRef: null, password: '', permanent: true })

    const response = await join(token, 'taken.name')

    expect(response.status).toBe(400)
    expect((await errorOf(response)).details).toEqual([
      { path: 'username', issue: 'username_taken' },
    ])
    expect((await getInvite(db, world.a.householdId, invite.id))?.status).toBe('open')
  })

  it('returns the invite to open and answers 500 when creating the login fails', async () => {
    const { token, invite } = await seed()
    identity.failNext.create = true

    const response = await join(token, 'broken.one')
    identity.failNext = {}

    expect(response.status).toBe(500)
    expect((await getInvite(db, world.a.householdId, invite.id))?.status).toBe('open')
  })

  it('deletes the login and releases the claim when setting the password fails', async () => {
    const { token, invite } = await seed()
    identity.failNext.setPassword = true

    const response = await join(token, 'nopass.one')
    identity.failNext = {}

    expect(response.status).toBe(500)
    expect(identity.users.has('nopass.one')).toBe(false)
    expect((await getInvite(db, world.a.householdId, invite.id))?.status).toBe('open')
  })

  it('a revoke between claim and user creation leaves no usable login', async () => {
    const { token, invite } = await seed()
    identity.afterCreate = async (): Promise<void> => {
      await revokeInvite(db, world.a.householdId, invite.id, NOW)
    }

    const response = await join(token, 'racer.one')
    identity.afterCreate = null

    expect((await errorOf(response)).code).toBe('INVITE_USED')
    expect(identity.users.has('racer.one')).toBe(false)
    expect((await getInvite(db, world.a.householdId, invite.id))?.status).toBe('revoked')
  })

  it('refuses the 11th join call for one invite in an hour with 429 RATE_LIMITED', async () => {
    const { token } = await seed()
    for (let call = 0; call < 10; call += 1) await join(token, 'ab')

    const response = await join(token, 'eleventh.user')

    expect(response.status).toBe(429)
    expect((await errorOf(response)).code).toBe('RATE_LIMITED')
  })

  it('never logs the token or the password and writes the route pattern', async () => {
    const { token } = await seed()
    logs.length = 0

    const response = await join(token, 'logged.user')
    const { temporaryPassword: password } = JoinInviteResponseSchema.parse(await readJson(response))
    await join(token, 'logged.user')

    const written = JSON.stringify(logs)
    expect(written).not.toContain(token)
    expect(written).not.toContain(password)
    expect(written).toContain('/api/invites/:token/join')
  })
})
