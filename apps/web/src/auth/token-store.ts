import {
  createCognitoAuth,
  type CognitoAuth,
  type StorageAdapter,
} from 'amazon-cognito-identity-js'
import { AuthFailure, toAuthFailure } from './auth-failure'

export type SignInOutcome = 'done' | 'newPasswordRequired'

export type RestoreOutcome = 'none' | 'signedIn' | 'ended' | 'unavailable'

export type TokenStore = {
  signIn: (username: string, password: string) => Promise<SignInOutcome>
  setNewPassword: (password: string) => Promise<void>
  restore: () => Promise<RestoreOutcome>
  getAccessToken: () => Promise<string>
  refresh: () => Promise<void>
  getUsername: () => Promise<string>
  changePassword: (current: string, next: string) => Promise<void>
  signOut: () => Promise<void>
  dispose: () => void
}

export type TokenStoreOptions = {
  userPoolId: string
  clientId: string
  fetch: (url: string, init: RequestInit) => Promise<Response>
  persistentStorage: Storage
}

const MEMORY_ONLY_SUFFIXES = ['.accessToken', '.idToken']

const ACCESS_TOKEN_SUFFIX = '.accessToken'

const EXPIRED_ACCESS_TOKEN = `${btoa('{"alg":"none"}')}.${btoa('{"exp":0,"origin_jti":"none"}')}.x`

function isMemoryOnly(key: string): boolean {
  return MEMORY_ONLY_SUFFIXES.some((suffix) => key.endsWith(suffix))
}

function readMemoryOnly(
  memory: Map<string, string>,
  persistent: Storage,
  key: string,
): string | null {
  const held = memory.get(key)
  if (held !== undefined) return held
  const refreshKey = key.replace(ACCESS_TOKEN_SUFFIX, '.refreshToken')
  const canRefresh = key.endsWith(ACCESS_TOKEN_SUFFIX) && persistent.getItem(refreshKey) !== null
  return canRefresh ? EXPIRED_ACCESS_TOKEN : null
}

function createSplitStorage(persistent: Storage): StorageAdapter {
  const memory = new Map<string, string>()
  const adapter: StorageAdapter = {
    getItem: (key) =>
      Promise.resolve(
        isMemoryOnly(key) ? readMemoryOnly(memory, persistent, key) : persistent.getItem(key),
      ),
    setItem: (key, value) => {
      if (isMemoryOnly(key)) memory.set(key, value)
      else persistent.setItem(key, value)
      return Promise.resolve()
    },
    removeItem: (key) => {
      memory.delete(key)
      persistent.removeItem(key)
      return Promise.resolve()
    },
  }
  return adapter
}

function hasStoredSession(persistent: Storage, clientId: string): boolean {
  return persistent.getItem(`CognitoIdentityServiceProvider.${clientId}.LastAuthUser`) !== null
}

function dropStoredTokens(persistent: Storage): void {
  const prefix = 'CognitoIdentityServiceProvider.'
  const keys = Array.from({ length: persistent.length }, (_, index) => persistent.key(index))
  for (const key of keys) {
    if (key?.startsWith(prefix)) persistent.removeItem(key)
  }
}

async function guarded<Result>(work: () => Promise<Result>): Promise<Result> {
  try {
    return await work()
  } catch (error) {
    throw toAuthFailure(error)
  }
}

async function readAccessToken(auth: CognitoAuth): Promise<string> {
  const session = await auth.fetchAuthSession()
  if (session.tokens === undefined) throw new AuthFailure('sessionEnded')
  return session.tokens.accessToken.toString()
}

export function createTokenStore(options: TokenStoreOptions): TokenStore {
  const auth = createCognitoAuth({
    userPoolId: options.userPoolId,
    clientId: options.clientId,
    fetch: options.fetch,
    tokenStorage: createSplitStorage(options.persistentStorage),
  })

  function toOutcome(isSignedIn: boolean): SignInOutcome {
    return isSignedIn ? 'done' : 'newPasswordRequired'
  }

  async function signIn(username: string, password: string): Promise<SignInOutcome> {
    const result = await guarded(() =>
      auth.signIn({
        username,
        password,
        options: { authFlowType: 'USER_AUTH', preferredChallenge: 'PASSWORD_SRP' },
      }),
    )
    return toOutcome(result.isSignedIn)
  }

  async function setNewPassword(password: string): Promise<void> {
    await guarded(() => auth.confirmSignIn({ challengeResponse: password }))
  }

  async function restore(): Promise<RestoreOutcome> {
    if (!hasStoredSession(options.persistentStorage, options.clientId)) return 'none'
    try {
      await readAccessToken(auth)
      return 'signedIn'
    } catch (error) {
      const failure = toAuthFailure(error)
      if (failure.kind !== 'sessionEnded') return 'unavailable'
      await signOut()
      return 'ended'
    }
  }

  async function getAccessToken(): Promise<string> {
    return guarded(() => readAccessToken(auth))
  }

  async function refresh(): Promise<void> {
    await guarded(() => auth.fetchAuthSession({ forceRefresh: true }))
  }

  async function getUsername(): Promise<string> {
    const user = await guarded(() => auth.getCurrentUser())
    return user.username
  }

  async function changePassword(current: string, next: string): Promise<void> {
    await guarded(() => auth.updatePassword({ oldPassword: current, newPassword: next }))
  }

  async function signOut(): Promise<void> {
    await auth.signOut().catch(() => undefined)
    dropStoredTokens(options.persistentStorage)
  }

  const store: TokenStore = {
    signIn,
    setNewPassword,
    restore,
    getAccessToken,
    refresh,
    getUsername,
    changePassword,
    signOut,
    dispose: () => {
      auth.dispose()
    },
  }
  return store
}
