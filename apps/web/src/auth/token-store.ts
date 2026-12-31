import {
  createCognitoAuth,
  type CognitoAuth,
  type StorageAdapter,
} from 'amazon-cognito-identity-js'
import { AuthFailure, toAuthFailure } from './auth-failure'

export type SignInOutcome = 'done' | 'newPasswordRequired'

export type SignedInUser = { username: string; userId: string }

export type RestoreOutcome = 'none' | 'signedIn' | 'ended' | 'unavailable'

export type TokenStore = {
  signIn: (username: string, password: string) => Promise<SignInOutcome>
  setNewPassword: (password: string) => Promise<void>
  restore: () => Promise<RestoreOutcome>
  getAccessToken: () => Promise<string>
  refresh: () => Promise<void>
  getUser: () => Promise<SignedInUser>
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

const SIGNED_IN_USER_KEY = 'family-hub.signed-in-user'

const PENDING_REVOKE_KEY = 'family-hub.pending-revoke'

const REVOKE_TARGET = 'AWSCognitoIdentityProviderService.RevokeToken'

const MEMORY_ONLY_SUFFIXES = ['.accessToken', '.idToken']

const ACCESS_TOKEN_SUFFIX = '.accessToken'

export const EXPIRED_ACCESS_TOKEN = `${btoa('{"alg":"none"}')}.${btoa('{"exp":0,"origin_jti":"none"}')}.x`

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

function readLastAuthUser(persistent: Storage, clientId: string): string | null {
  return persistent.getItem(`CognitoIdentityServiceProvider.${clientId}.LastAuthUser`)
}

function readStoredRefreshToken(persistent: Storage, clientId: string): string | null {
  const username = readLastAuthUser(persistent, clientId)
  if (username === null) return null
  return persistent.getItem(`CognitoIdentityServiceProvider.${clientId}.${username}.refreshToken`)
}

function readStoredUser(persistent: Storage, clientId: string): SignedInUser | null {
  const stored = persistent.getItem(SIGNED_IN_USER_KEY)
  if (stored === null) return null
  try {
    const parsed: unknown = JSON.parse(stored)
    const username: unknown =
      typeof parsed === 'object' && parsed !== null ? Reflect.get(parsed, 'username') : null
    const userId: unknown =
      typeof parsed === 'object' && parsed !== null ? Reflect.get(parsed, 'userId') : null
    const isOwner = username === readLastAuthUser(persistent, clientId)
    return isOwner && typeof username === 'string' && typeof userId === 'string'
      ? { username, userId }
      : null
  } catch {
    return null
  }
}

function isRevokeRequest(init: RequestInit): boolean {
  return new Headers(init.headers).get('X-Amz-Target') === REVOKE_TARGET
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
  const revokeAnswers: number[] = []

  function trackedFetch(url: string, init: RequestInit): Promise<Response> {
    const request = options.fetch(url, init)
    if (!isRevokeRequest(init)) return request
    return request.then((response) => {
      revokeAnswers.push(response.status)
      return response
    })
  }

  const auth = createCognitoAuth({
    userPoolId: options.userPoolId,
    clientId: options.clientId,
    fetch: trackedFetch,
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

  async function retryPendingRevoke(): Promise<void> {
    const token = options.persistentStorage.getItem(PENDING_REVOKE_KEY)
    if (token === null) return
    const region = options.userPoolId.split('_')[0] ?? ''
    const response = await options
      .fetch(`https://cognito-idp.${region}.amazonaws.com/`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-amz-json-1.1',
          'X-Amz-Target': REVOKE_TARGET,
        },
        body: JSON.stringify({ Token: token, ClientId: options.clientId }),
      })
      .catch(() => null)
    if (response !== null && response.status < 500) {
      options.persistentStorage.removeItem(PENDING_REVOKE_KEY)
    }
  }

  async function restore(): Promise<RestoreOutcome> {
    void retryPendingRevoke()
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

  async function getUser(): Promise<SignedInUser> {
    try {
      const user = await guarded(() => auth.getCurrentUser())
      const signedIn = { username: user.username, userId: user.userId }
      options.persistentStorage.setItem(SIGNED_IN_USER_KEY, JSON.stringify(signedIn))
      return signedIn
    } catch (error) {
      const stored = readStoredUser(options.persistentStorage, options.clientId)
      if (stored === null) throw error
      return stored
    }
  }

  async function changePassword(current: string, next: string): Promise<void> {
    await guarded(() => auth.updatePassword({ oldPassword: current, newPassword: next }))
  }

  async function signOut(): Promise<void> {
    const refreshToken = readStoredRefreshToken(options.persistentStorage, options.clientId)
    revokeAnswers.length = 0
    await auth.signOut().catch(() => undefined)
    dropStoredTokens(options.persistentStorage)
    options.persistentStorage.removeItem(SIGNED_IN_USER_KEY)
    if (refreshToken !== null && !revokeAnswers.some((status) => status < 500)) {
      options.persistentStorage.setItem(PENDING_REVOKE_KEY, refreshToken)
    }
  }

  const store: TokenStore = {
    signIn,
    setNewPassword,
    restore,
    getAccessToken,
    refresh,
    getUser,
    changePassword,
    signOut,
    dispose: () => {
      auth.dispose()
    },
  }
  return store
}
