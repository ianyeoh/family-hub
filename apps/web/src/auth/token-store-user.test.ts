import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthFailure } from './auth-failure'
import { EXPIRED_ACCESS_TOKEN } from './token-store'
import {
  created,
  harness,
  PASSWORD,
  restoreThroughRetries,
  throughRetries,
} from '../testing/token-store-harness'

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
    await restoreThroughRetries(reloaded.store)

    const user = await throughRetries(() => reloaded.store.getUser())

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
