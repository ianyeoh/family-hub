import { ApiError, type ApiClient, type SessionResponse } from '@family-hub/api-client'
import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { createFakeTokenStore, type FakeTokenStore } from '../testing/fake-token-store'
import { UNUSED_HOUSEHOLD_API } from '../testing/render-app'
import { SessionProvider } from './session-provider'
import { useSession, type SessionContextValue } from './use-session'

const SESSION: SessionResponse = {
  userId: 'u1',
  householdId: null,
  memberId: null,
  role: null,
  permissions: [],
}

type SessionAnswer = SessionResponse | ApiError

function fakeApi(answers: SessionAnswer[]): { api: ApiClient; calls: () => number } {
  let calls = 0
  const api: ApiClient = {
    ...UNUSED_HOUSEHOLD_API,
    getSession: () => {
      const answer = answers[Math.min(calls, answers.length - 1)]
      calls += 1
      if (answer === undefined || answer instanceof ApiError) {
        return Promise.reject(answer ?? new ApiError(null, 'NETWORK'))
      }
      return Promise.resolve(answer)
    },
  }
  return { api, calls: () => calls }
}

let latest: SessionContextValue | null = null

function Probe(): React.JSX.Element {
  latest = useSession()
  return <p>{latest.state.status}</p>
}

function mount(
  tokens: FakeTokenStore,
  api: ApiClient,
  clearLocalData = (): Promise<void> => Promise.resolve(),
): void {
  render(
    <SessionProvider tokens={tokens} api={api} clearLocalData={clearLocalData}>
      <Probe />
    </SessionProvider>,
  )
}

function current(): SessionContextValue {
  if (latest === null) throw new Error('no session context')
  return latest
}

describe('FH-41 session', () => {
  afterEach(() => {
    cleanup()
    latest = null
    window.localStorage.clear()
  })

  it('shows signed out when there are no stored tokens', async () => {
    mount(createFakeTokenStore(), fakeApi([SESSION]).api)

    expect(await screen.findByText('signedOut')).toBeTruthy()
  })

  it('loads the session when stored tokens restore', async () => {
    const tokens = createFakeTokenStore()
    tokens.restoreOutcome = 'signedIn'
    mount(tokens, fakeApi([SESSION]).api)

    expect(await screen.findByText('ready')).toBeTruthy()
  })

  it('refreshes once on TOKEN_EXPIRED and then retries', async () => {
    const tokens = createFakeTokenStore()
    tokens.restoreOutcome = 'signedIn'
    const { api, calls } = fakeApi([new ApiError(401, 'TOKEN_EXPIRED'), SESSION])
    mount(tokens, api)

    expect(await screen.findByText('ready')).toBeTruthy()
    expect(tokens.calls.filter((call) => call === 'refresh')).toHaveLength(1)
    expect(calls()).toBe(2)
  })

  it('refreshes once on TOKEN_EXPIRED and then gives up', async () => {
    const tokens = createFakeTokenStore()
    tokens.restoreOutcome = 'signedIn'
    const { api, calls } = fakeApi([new ApiError(401, 'TOKEN_EXPIRED')])
    mount(tokens, api)

    expect(await screen.findByText('signedOut')).toBeTruthy()
    expect(tokens.calls.filter((call) => call === 'refresh')).toHaveLength(1)
    expect(calls()).toBe(2)
    expect(tokens.calls).toContain('signOut')
  })

  it('shows the session ended notice when the stored session ended', async () => {
    const tokens = createFakeTokenStore()
    tokens.restoreOutcome = 'ended'
    mount(tokens, fakeApi([SESSION]).api)

    await screen.findByText('signedOut')

    expect(current().state).toEqual({ status: 'signedOut', notice: 'sessionEnded' })
  })

  it('keeps the tokens when the refresh fails with a network error', async () => {
    const tokens = createFakeTokenStore()
    tokens.restoreOutcome = 'signedIn'
    tokens.refreshFailure = 'offline'
    mount(tokens, fakeApi([new ApiError(401, 'TOKEN_EXPIRED')]).api)

    expect(await screen.findByText('error')).toBeTruthy()
    expect(tokens.hasTokens).toBe(true)
    expect(tokens.calls).not.toContain('signOut')
  })

  it('shows an error and keeps the tokens when the session fetch fails', async () => {
    const tokens = createFakeTokenStore()
    tokens.restoreOutcome = 'unavailable'
    mount(tokens, fakeApi([new ApiError(null, 'NETWORK')]).api)

    expect(await screen.findByText('error')).toBeTruthy()
    expect(tokens.calls).not.toContain('signOut')
  })

  it('loads the session again when retry is called after an error', async () => {
    const tokens = createFakeTokenStore()
    tokens.restoreOutcome = 'signedIn'
    mount(tokens, fakeApi([new ApiError(500, 'INTERNAL'), SESSION]).api)
    await screen.findByText('error')

    await act(() => current().retry())

    expect(await screen.findByText('ready')).toBeTruthy()
  })

  it('loads the session after a correct sign-in', async () => {
    const tokens = createFakeTokenStore()
    mount(tokens, fakeApi([SESSION]).api)
    await screen.findByText('signedOut')

    const result = await act(() => current().signIn('mia', 'a password'))

    expect(result).toEqual({ step: 'session' })
    await waitFor(() => {
      expect(current().state.status).toBe('ready')
    })
  })

  it('asks for a new password when the login has a temporary password', async () => {
    const tokens = createFakeTokenStore()
    tokens.signInOutcome = 'newPasswordRequired'
    mount(tokens, fakeApi([SESSION]).api)
    await screen.findByText('signedOut')

    const result = await act(() => current().signIn('mia', 'temporary'))
    const saved = await act(() => current().setNewPassword('a much longer password'))

    expect(result).toEqual({ step: 'newPassword' })
    expect(saved).toEqual({ step: 'session' })
  })

  it('returns the failure when sign-in fails', async () => {
    const tokens = createFakeTokenStore()
    tokens.signInFailure = 'wrong'
    mount(tokens, fakeApi([SESSION]).api)
    await screen.findByText('signedOut')

    const result = await act(() => current().signIn('mia', 'nope'))

    expect(result).toEqual({ step: 'failed', failure: 'wrong' })
  })

  it('clears the tokens and the local data on sign-out', async () => {
    const tokens = createFakeTokenStore()
    tokens.restoreOutcome = 'signedIn'
    let cleared = 0
    mount(tokens, fakeApi([SESSION]).api, () => {
      cleared += 1
      return Promise.resolve()
    })
    await screen.findByText('ready')

    await act(() => current().signOut())

    expect(current().state).toEqual({ status: 'signedOut', notice: null })
    expect(tokens.calls).toContain('signOut')
    expect(cleared).toBe(1)
  })

  it('keeps showing the last session when the session fetch fails with a network error', async () => {
    const tokens = createFakeTokenStore()
    tokens.restoreOutcome = 'signedIn'
    const first = fakeApi([SESSION])
    mount(tokens, first.api)
    await screen.findByText('ready')
    cleanup()

    const offline = createFakeTokenStore()
    offline.restoreOutcome = 'unavailable'
    mount(offline, fakeApi([new ApiError(null, 'NETWORK')]).api)

    expect(await screen.findByText('ready')).toBeTruthy()
  })

  it('shows an error when the session fetch fails and no session was stored', async () => {
    const tokens = createFakeTokenStore()
    tokens.restoreOutcome = 'unavailable'
    mount(tokens, fakeApi([new ApiError(null, 'NETWORK')]).api)

    expect(await screen.findByText('error')).toBeTruthy()
  })

  it('forgets the last session on sign-out', async () => {
    const tokens = createFakeTokenStore()
    tokens.restoreOutcome = 'signedIn'
    mount(tokens, fakeApi([SESSION]).api)
    await screen.findByText('ready')

    await act(() => current().signOut())

    expect(window.localStorage.length).toBe(0)
  })

  it('does not show the last session after the session ended', async () => {
    const tokens = createFakeTokenStore()
    tokens.restoreOutcome = 'signedIn'
    mount(tokens, fakeApi([SESSION]).api)
    await screen.findByText('ready')
    cleanup()

    const ended = createFakeTokenStore()
    ended.restoreOutcome = 'signedIn'
    mount(ended, fakeApi([new ApiError(401, 'UNAUTHENTICATED')]).api)

    expect(await screen.findByText('signedOut')).toBeTruthy()
    expect(window.localStorage.length).toBe(0)
  })

  it('does not show another user cached session after a new sign-in fails to load offline', async () => {
    const earlier: SessionResponse = { ...SESSION, userId: 'sub-ana', householdId: 'hh-ana' }
    window.localStorage.setItem(
      'family-hub.last-session',
      JSON.stringify({ userId: 'sub-ana', session: earlier }),
    )
    const tokens = createFakeTokenStore()
    tokens.userId = 'sub-ben'
    mount(tokens, fakeApi([new ApiError(null, 'NETWORK')]).api)
    await screen.findByText('signedOut')

    await act(() => current().signIn('ben', 'a password'))

    await waitFor(() => {
      expect(current().state.status).toBe('error')
    })
    expect(JSON.stringify(current().state)).not.toContain('hh-ana')
  })

  it('does not use the cached session right after sign-in even for the same user', async () => {
    window.localStorage.setItem(
      'family-hub.last-session',
      JSON.stringify({ userId: 'sub-mia', session: SESSION }),
    )
    const tokens = createFakeTokenStore()
    mount(tokens, fakeApi([new ApiError(null, 'NETWORK')]).api)
    await screen.findByText('signedOut')

    await act(() => current().signIn('mia', 'a password'))

    await waitFor(() => {
      expect(current().state.status).toBe('error')
    })
  })

  it('does not show another user cached session when the stored tokens belong to someone else', async () => {
    window.localStorage.setItem(
      'family-hub.last-session',
      JSON.stringify({ userId: 'sub-ana', session: SESSION }),
    )
    const tokens = createFakeTokenStore()
    tokens.restoreOutcome = 'unavailable'
    tokens.userId = 'sub-ben'
    mount(tokens, fakeApi([new ApiError(null, 'NETWORK')]).api)

    expect(await screen.findByText('error')).toBeTruthy()
  })

  it('forgets the cached session and clears local data when the stored session ended', async () => {
    window.localStorage.setItem(
      'family-hub.last-session',
      JSON.stringify({ userId: 'sub-mia', session: SESSION }),
    )
    const tokens = createFakeTokenStore()
    tokens.restoreOutcome = 'ended'
    let cleared = 0
    mount(tokens, fakeApi([SESSION]).api, () => {
      cleared += 1
      return Promise.resolve()
    })

    await screen.findByText('signedOut')

    expect(cleared).toBe(1)
    expect(window.localStorage.getItem('family-hub.last-session')).toBeNull()
    expect(tokens.calls).toContain('signOut')
  })

  it('forgets the cached session and clears local data after a second 401', async () => {
    const tokens = createFakeTokenStore()
    tokens.restoreOutcome = 'signedIn'
    let cleared = 0
    mount(tokens, fakeApi([new ApiError(401, 'UNAUTHENTICATED')]).api, () => {
      cleared += 1
      return Promise.resolve()
    })

    await screen.findByText('signedOut')

    expect(cleared).toBe(1)
    expect(window.localStorage.getItem('family-hub.last-session')).toBeNull()
    expect(tokens.calls).toContain('signOut')
  })
})
