import { AuthFailure } from '../auth/auth-failure'
import type { AuthFailureKind } from '../auth/classify-auth-error'
import type { RestoreOutcome, SignInOutcome, TokenStore } from '../auth/token-store'

export type FakeTokenStore = TokenStore & {
  calls: string[]
  restoreOutcome: RestoreOutcome
  signInOutcome: SignInOutcome
  signInFailure: AuthFailureKind | null
  refreshFailure: AuthFailureKind | null
  hasTokens: boolean
  userId: string
}

export function createFakeTokenStore(): FakeTokenStore {
  const store: FakeTokenStore = {
    calls: [],
    restoreOutcome: 'none',
    signInOutcome: 'done',
    signInFailure: null,
    refreshFailure: null,
    hasTokens: false,
    userId: 'sub-mia',
    signIn: (username) => {
      store.calls.push(`signIn:${username}`)
      if (store.signInFailure !== null) return Promise.reject(new AuthFailure(store.signInFailure))
      store.hasTokens = store.signInOutcome === 'done'
      return Promise.resolve(store.signInOutcome)
    },
    setNewPassword: () => {
      store.calls.push('setNewPassword')
      store.hasTokens = true
      return Promise.resolve()
    },
    restore: () => {
      store.calls.push('restore')
      store.hasTokens =
        store.restoreOutcome === 'signedIn' || store.restoreOutcome === 'unavailable'
      return Promise.resolve(store.restoreOutcome)
    },
    getAccessToken: () => Promise.resolve('access-token'),
    refresh: () => {
      store.calls.push('refresh')
      if (store.refreshFailure === null) return Promise.resolve()
      return Promise.reject(new AuthFailure(store.refreshFailure))
    },
    getUser: () => Promise.resolve({ username: 'mia', userId: store.userId }),
    changePassword: (current) => {
      store.calls.push(`changePassword:${current}`)
      return Promise.resolve()
    },
    signOut: () => {
      store.calls.push('signOut')
      store.hasTokens = false
      return Promise.resolve()
    },
    dispose: () => undefined,
  }
  return store
}
