import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createFakeCognito, type FakeCognito } from '../testing/fake-cognito'
import { AuthFailure } from './auth-failure'
import { createTokenStore, EXPIRED_ACCESS_TOKEN, type TokenStore } from './token-store'

const PASSWORD = 'correct horse battery'

type Harness = { fake: FakeCognito; store: TokenStore }

const created: TokenStore[] = []

function harness(users: Parameters<typeof createFakeCognito>[0], shared?: FakeCognito): Harness {
  const fake = shared ?? createFakeCognito(users, () => Math.floor(Date.now() / 1000))
  const store = createTokenStore({
    userPoolId: 'us-east-1_test',
    clientId: 'client',
    fetch: fake.fetch,
    persistentStorage: window.localStorage,
  })
  created.push(store)
  return { fake, store }
}

function persistedText(): string {
  const entries = Array.from({ length: window.localStorage.length }, (_, index) => {
    const key = window.localStorage.key(index) ?? ''
    return [key, window.localStorage.getItem(key)]
  })
  return JSON.stringify(entries)
}

describe('FH-41 token store', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  afterEach(() => {
    for (const store of created.splice(0)) store.dispose()
    window.localStorage.clear()
  })

  it('signs in with USER_AUTH and the PASSWORD_SRP challenge', async () => {
    const { fake, store } = harness({ mia: 'ok' })

    const outcome = await store.signIn('Mia', PASSWORD)

    const start = fake.requests.find((request) => request.target === 'InitiateAuth')
    expect(outcome).toBe('done')
    expect(start?.body['AuthFlow']).toBe('USER_AUTH')
    expect(JSON.stringify(start?.body)).toContain('PASSWORD_SRP')
  })

  it('never puts the password in a request', async () => {
    const { fake, store } = harness({ mia: 'ok' })

    await store.signIn('mia', PASSWORD)

    expect(JSON.stringify(fake.requests)).not.toContain(PASSWORD)
  })

  it('keeps only the refresh token in persistent storage', async () => {
    const { store } = harness({ mia: 'ok' })

    await store.signIn('mia', PASSWORD)

    const stored = persistedText()
    expect(stored).toContain('refresh-mia')
    expect(stored).not.toContain('"AccessToken"')
    expect(stored.match(/accessToken|idToken/g)).toBeNull()
  })

  it('returns the access token after sign-in', async () => {
    const { store } = harness({ mia: 'ok' })
    await store.signIn('mia', PASSWORD)

    const token = await store.getAccessToken()

    expect(token.split('.')).toHaveLength(3)
  })

  it('asks for a new password when the login has a temporary password', async () => {
    const { store } = harness({ mia: 'newPassword' })

    const outcome = await store.signIn('mia', 'temporary-pass')
    await store.setNewPassword('a much longer password')

    expect(outcome).toBe('newPasswordRequired')
    expect((await store.getUser()).username).toBe('mia')
  })

  it('throws a wrong failure when the password is wrong', async () => {
    const { store } = harness({ mia: 'wrong' })

    const error = await store.signIn('mia', 'nope').catch((caught: unknown) => caught)

    expect(error).toBeInstanceOf(AuthFailure)
    expect(error).toMatchObject({ kind: 'wrong' })
  })

  it('throws a locked failure when Cognito reports too many attempts', async () => {
    const { store } = harness({ mia: 'locked' })

    const error = await store.signIn('mia', 'nope').catch((caught: unknown) => caught)

    expect(error).toMatchObject({ kind: 'locked' })
  })

  it('revokes the refresh token on sign-out', async () => {
    const { fake, store } = harness({ mia: 'ok' })
    await store.signIn('mia', PASSWORD)

    await store.signOut()

    const revoke = fake.requests.filter((request) => request.target === 'RevokeToken')
    expect(revoke).toHaveLength(1)
    expect(revoke[0]?.body['Token']).toBe('refresh-mia')
  })

  it('drops the tokens on sign-out', async () => {
    const { store } = harness({ mia: 'ok' })
    await store.signIn('mia', PASSWORD)

    await store.signOut()

    expect(window.localStorage.length).toBe(0)
    expect(await store.restore()).toBe('none')
  })

  it('signs in again from the stored refresh token after a reload', async () => {
    const first = harness({ mia: 'ok' })
    await first.store.signIn('mia', PASSWORD)

    const reloaded = harness({ mia: 'ok' })
    const outcome = await reloaded.store.restore()

    expect(outcome).toBe('signedIn')
    expect(reloaded.fake.requests.map((request) => request.target)).toContain(
      'GetTokensFromRefreshToken',
    )
  })

  it('ends the session and drops the tokens when the refresh token is revoked', async () => {
    const first = harness({ mia: 'ok' })
    await first.store.signIn('mia', PASSWORD)
    const reloaded = harness({ mia: 'ok' })
    reloaded.fake.setRefresh('revoked')

    const outcome = await reloaded.store.restore()

    expect(outcome).toBe('ended')
    expect(window.localStorage.length).toBe(0)
  })

  it('keeps the tokens when the refresh fails with a network error', async () => {
    const first = harness({ mia: 'ok' })
    await first.store.signIn('mia', PASSWORD)
    const reloaded = harness({ mia: 'ok' })
    reloaded.fake.setRefresh('offline')

    const outcome = await reloaded.store.restore()

    expect(outcome).toBe('unavailable')
    expect(persistedText()).toContain('refresh-mia')
  })

  it('keeps the tokens when Cognito answers with a server error on refresh', async () => {
    const first = harness({ mia: 'ok' })
    await first.store.signIn('mia', PASSWORD)
    const reloaded = harness({ mia: 'ok' })
    reloaded.fake.setRefresh('unavailable')

    const outcome = await reloaded.store.restore()

    expect(outcome).toBe('unavailable')
    expect(persistedText()).toContain('refresh-mia')
  })

  it('refreshes the access token on demand', async () => {
    const { fake, store } = harness({ mia: 'ok' })
    await store.signIn('mia', PASSWORD)

    await store.refresh()

    expect(
      fake.requests.filter((request) => request.target === 'GetTokensFromRefreshToken'),
    ).toHaveLength(1)
  })

  it('throws a wrong failure when the current password is wrong on change', async () => {
    const { fake, store } = harness({ mia: 'ok' })
    await store.signIn('mia', PASSWORD)
    fake.setChangePassword('wrong')

    const error = await store
      .changePassword('bad', 'a much longer password')
      .catch((caught: unknown) => caught)

    expect(error).toMatchObject({ kind: 'wrong' })
  })

  it('changes the password with the access token', async () => {
    const { fake, store } = harness({ mia: 'ok' })
    await store.signIn('mia', PASSWORD)

    await store.changePassword(PASSWORD, 'a much longer password')

    const change = fake.requests.find((request) => request.target === 'ChangePassword')
    expect(change?.body['AccessToken']).toEqual(expect.any(String))
  })
})

describe('FH-41 token store user and revocation', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  afterEach(() => {
    for (const store of created.splice(0)) store.dispose()
    window.localStorage.clear()
  })

  it('reports the user id of the stored tokens after a reload while offline', async () => {
    const first = harness({ mia: 'ok' })
    await first.store.signIn('mia', PASSWORD)
    await first.store.getUser()
    const reloaded = harness({ mia: 'ok' })
    reloaded.fake.setRefresh('offline')
    await reloaded.store.restore()

    const user = await reloaded.store.getUser()

    expect(user).toEqual({ username: 'mia', userId: 'sub-mia' })
  })

  it('does not report a remembered user who no longer owns the stored tokens', async () => {
    const first = harness({ mia: 'ok', ben: 'ok' })
    await first.store.signIn('mia', PASSWORD)
    await first.store.getUser()
    window.localStorage.setItem('CognitoIdentityServiceProvider.client.LastAuthUser', 'ben')
    const reloaded = harness({ mia: 'ok', ben: 'ok' })
    reloaded.fake.setRefresh('offline')
    await reloaded.store.restore()

    const error = await reloaded.store.getUser().catch((caught: unknown) => caught)

    expect(error).toBeInstanceOf(AuthFailure)
  })

  it('revokes the refresh token on sign-out after a reload before any refresh', async () => {
    const first = harness({ mia: 'ok' })
    await first.store.signIn('mia', PASSWORD)
    const reloaded = harness({ mia: 'ok' })

    await reloaded.store.signOut()

    const revoke = reloaded.fake.requests.filter((request) => request.target === 'RevokeToken')
    expect(revoke).toHaveLength(1)
    expect(revoke[0]?.body['Token']).toBe('refresh-mia')
  })

  it('keeps a pending revoke when sign-out happens offline', async () => {
    const { fake, store } = harness({ mia: 'ok' })
    await store.signIn('mia', PASSWORD)
    fake.setRevoke('offline')

    await store.signOut()

    expect(window.localStorage.getItem('family-hub.pending-revoke')).toBe('refresh-mia')
    expect(
      window.localStorage.getItem('CognitoIdentityServiceProvider.client.LastAuthUser'),
    ).toBeNull()
  })

  it('revokes the pending token on the next start and forgets it', async () => {
    const first = harness({ mia: 'ok' })
    await first.store.signIn('mia', PASSWORD)
    first.fake.setRevoke('offline')
    await first.store.signOut()
    const next = harness({ mia: 'ok' })

    await next.store.restore()

    await vi.waitFor(() => {
      expect(window.localStorage.getItem('family-hub.pending-revoke')).toBeNull()
    })
    const revoke = next.fake.requests.filter((request) => request.target === 'RevokeToken')
    expect(revoke[0]?.body['Token']).toBe('refresh-mia')
  })

  it('keeps the pending revoke while the next start is still offline', async () => {
    const first = harness({ mia: 'ok' })
    await first.store.signIn('mia', PASSWORD)
    first.fake.setRevoke('offline')
    await first.store.signOut()
    const next = harness({ mia: 'ok' })
    next.fake.setRevoke('offline')

    await next.store.restore()

    await vi.waitFor(() => {
      expect(next.fake.requests.map((request) => request.target)).toContain('RevokeToken')
    })
    expect(window.localStorage.getItem('family-hub.pending-revoke')).toBe('refresh-mia')
  })

  it('keeps the placeholder access token revocable', () => {
    expect(EXPIRED_ACCESS_TOKEN.split('.')[1]).toBeDefined()
    expect(atob(EXPIRED_ACCESS_TOKEN.split('.')[1] ?? '')).toContain('origin_jti')
  })
})

describe('FH-201 refresh token rotation', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  afterEach(() => {
    for (const store of created.splice(0)) store.dispose()
    window.localStorage.clear()
  })

  it('stores the new refresh token after a refresh', async () => {
    const { fake, store } = harness({ mia: 'ok' })
    fake.rotateRefreshTokens()
    await store.signIn('mia', PASSWORD)

    await store.refresh()

    expect(persistedText()).toContain('refresh-mia-1')
    expect(persistedText()).not.toContain('"refresh-mia"')
  })

  it('ends the session when the old refresh token is used again', async () => {
    const { fake, store } = harness({ mia: 'ok' })
    fake.rotateRefreshTokens()
    await store.signIn('mia', PASSWORD)
    await store.refresh()
    const reloaded = harness({ mia: 'ok' }, fake)
    window.localStorage.setItem(
      'CognitoIdentityServiceProvider.client.mia.refreshToken',
      'refresh-mia',
    )

    const outcome = await reloaded.store.restore()

    expect(outcome).toBe('ended')
    expect(window.localStorage.length).toBe(0)
  })

  it('keeps a valid session when two refreshes start together and the first write lands first', async () => {
    const { fake } = harness({ mia: 'ok' })
    fake.rotateRefreshTokens()
    await harness({ mia: 'ok' }, fake).store.signIn('mia', PASSWORD)
    fake.holdRefreshResponses(2)
    const restoreOne = harness({ mia: 'ok' }, fake).store.restore()
    const restoreTwo = harness({ mia: 'ok' }, fake).store.restore()
    await vi.waitFor(() => {
      const sent = fake.requests.filter((request) => request.target === 'GetTokensFromRefreshToken')
      expect(sent).toHaveLength(2)
    })

    fake.releaseRefreshResponse(0)
    expect(await restoreOne).toBe('signedIn')
    fake.releaseRefreshResponse(1)

    expect(await restoreTwo).toBe('signedIn')
    expect(persistedText()).toMatch(/refresh-mia-\d/)
    expect(persistedText()).not.toContain('"refresh-mia"')
  })
})
