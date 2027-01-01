import type { SessionResponse } from '@family-hub/api-client'
import { createContext, useContext } from 'react'
import type { AuthFailureKind } from './classify-auth-error'

export type SessionState =
  | { status: 'loading' }
  | { status: 'signedOut'; notice: 'sessionEnded' | null }
  | { status: 'ready'; session: SessionResponse; username: string }
  | { status: 'error' }

export type SignInResult =
  { step: 'session' } | { step: 'newPassword' } | { step: 'failed'; failure: AuthFailureKind }

export type SessionContextValue = {
  state: SessionState
  signIn: (username: string, password: string) => Promise<SignInResult>
  setNewPassword: (password: string) => Promise<SignInResult>
  retry: () => Promise<void>
  signOut: () => Promise<void>
  changePassword: (current: string, next: string) => Promise<void>
}

export const SessionContext = createContext<SessionContextValue | null>(null)

export function useSession(): SessionContextValue {
  const value = useContext(SessionContext)
  if (value === null) throw new Error('useSession needs a SessionProvider')
  return value
}
