import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { created, harness, PASSWORD, persistedText } from '../testing/token-store-harness'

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
