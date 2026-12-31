import type { ApiClient, SessionResponse } from '@family-hub/api-client'
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { toAuthFailure } from './auth-failure'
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
  children: ReactNode
}

function recallOffline(fetched: FetchedSession): SessionResponse | null {
  return fetched.outcome === 'error' && fetched.isOffline ? recallSession() : null
}

const SESSION_STARTED: SignInResult = { step: 'session' }

async function readUsername(tokens: TokenStore): Promise<string> {
  return tokens.getUsername().catch(() => '')
}

export function SessionProvider({
  tokens,
  api,
  clearLocalData,
  children,
}: SessionProviderProps): React.JSX.Element {
  const [state, setState] = useState<SessionState>({ status: 'loading' })

  const load = useCallback(async (): Promise<void> => {
    const fetched = await fetchSession(api, tokens)
    const session = fetched.outcome === 'ready' ? fetched.session : recallOffline(fetched)
    if (fetched.outcome === 'ready') rememberSession(fetched.session)
    if (session !== null) {
      setState({ status: 'ready', session, username: await readUsername(tokens) })
      return
    }
    if (fetched.outcome === 'error') {
      setState({ status: 'error' })
      return
    }
    forgetSession()
    await tokens.signOut()
    setState({ status: 'signedOut', notice: 'sessionEnded' })
  }, [api, tokens])

  useEffect(() => {
    let isCurrent = true
    async function start(): Promise<void> {
      const restored = await tokens.restore()
      if (!isCurrent) return
      if (restored === 'none') setState({ status: 'signedOut', notice: null })
      else if (restored === 'ended') setState({ status: 'signedOut', notice: 'sessionEnded' })
      else await load()
    }
    void start()
    return (): void => {
      isCurrent = false
    }
  }, [tokens, load])

  const finishSignIn = useCallback(async (): Promise<SignInResult> => {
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
    forgetSession()
    await tokens.signOut()
    await clearLocalData().catch(() => undefined)
    setState({ status: 'signedOut', notice: null })
  }, [tokens, clearLocalData])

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
