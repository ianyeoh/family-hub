import type { ApiClient, SessionResponse } from '@family-hub/api-client'
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { toAuthFailure } from './auth-failure'
import type { LocalDataOwner } from '../documents/family-hub-database'
import { fetchSession, type FetchedSession } from './fetch-session'
import { forgetSession, recallSession, rememberSession } from './session-cache'
import type { TokenStore } from './token-store'
import {
  SessionContext,
  type SessionContextValue,
  type SessionState,
  type SignInResult,
} from './use-session'

export type SessionProviderProps = {
  tokens: TokenStore
  api: ApiClient
  clearLocalData: () => Promise<void>
  claimLocalData?: ((owner: LocalDataOwner) => Promise<void>) | undefined
  children: ReactNode
}

type KnownUser = { username: string; userId: string | null }

function recallOffline(fetched: FetchedSession, user: KnownUser): SessionResponse | null {
  const isOffline = fetched.outcome === 'error' && fetched.isOffline
  return isOffline && user.userId !== null ? recallSession(user.userId) : null
}

const SESSION_STARTED: SignInResult = { step: 'session' }

async function readUser(tokens: TokenStore): Promise<KnownUser> {
  return tokens.getUser().catch(() => ({ username: '', userId: null }))
}

export function SessionProvider({
  tokens,
  api,
  clearLocalData,
  claimLocalData,
  children,
}: SessionProviderProps): React.JSX.Element {
  const [state, setState] = useState<SessionState>({ status: 'loading' })

  const endSession = useCallback(async (): Promise<void> => {
    forgetSession()
    await tokens.signOut()
    await clearLocalData()
  }, [tokens, clearLocalData])

  const finishSession = useCallback(
    async (notice: 'sessionEnded' | null): Promise<void> => {
      try {
        await endSession()
      } finally {
        setState({ status: 'signedOut', notice })
      }
    },
    [endSession],
  )

  const claimOwner = useCallback(
    async (session: SessionResponse): Promise<boolean> => {
      const { householdId, memberId } = session
      if (!claimLocalData || householdId === null || memberId === null) return true
      try {
        await claimLocalData({ householdId, memberId })
        return true
      } catch {
        return false
      }
    },
    [claimLocalData],
  )

  const load = useCallback(async (): Promise<void> => {
    const fetched = await fetchSession(api, tokens)
    const user = await readUser(tokens)
    if (fetched.outcome === 'ready' && user.userId !== null) {
      rememberSession(user.userId, fetched.session)
    }
    const recalled = recallOffline(fetched, user)
    const session = fetched.outcome === 'ready' ? fetched.session : recalled
    if (session !== null) {
      if (!(await claimOwner(session))) {
        setState({ status: 'error' })
        return
      }
      setState({ status: 'ready', session, username: user.username })
      return
    }
    if (fetched.outcome === 'error') {
      setState({ status: 'error' })
      return
    }
    await finishSession('sessionEnded')
  }, [api, tokens, finishSession, claimOwner])

  useEffect(() => {
    let isCurrent = true
    async function start(): Promise<void> {
      const restored = await tokens.restore()
      if (!isCurrent) return
      if (restored === 'none') {
        setState({ status: 'signedOut', notice: null })
      } else if (restored === 'ended') {
        await finishSession('sessionEnded')
      } else {
        await load()
      }
    }
    void start()
    return (): void => {
      isCurrent = false
    }
  }, [tokens, load, finishSession])

  const finishSignIn = useCallback(async (): Promise<SignInResult> => {
    forgetSession()
    await load()
    return SESSION_STARTED
  }, [load])

  const signIn = useCallback(
    async (username: string, password: string): Promise<SignInResult> => {
      try {
        const outcome = await tokens.signIn(username, password)
        return outcome === 'newPasswordRequired' ? { step: 'newPassword' } : await finishSignIn()
      } catch (error) {
        return { step: 'failed', failure: toAuthFailure(error).kind }
      }
    },
    [tokens, finishSignIn],
  )

  const setNewPassword = useCallback(
    async (password: string): Promise<SignInResult> => {
      try {
        await tokens.setNewPassword(password)
        return await finishSignIn()
      } catch (error) {
        return { step: 'failed', failure: toAuthFailure(error).kind }
      }
    },
    [tokens, finishSignIn],
  )

  const retry = useCallback(async (): Promise<void> => {
    setState({ status: 'loading' })
    await load()
  }, [load])

  const signOut = useCallback(async (): Promise<void> => {
    await finishSession(null)
  }, [finishSession])

  const value = useMemo<SessionContextValue>(
    () => ({
      state,
      signIn,
      setNewPassword,
      retry,
      signOut,
      changePassword: (current: string, next: string): Promise<void> =>
        tokens.changePassword(current, next),
    }),
    [state, signIn, setNewPassword, retry, signOut, tokens],
  )

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
}
