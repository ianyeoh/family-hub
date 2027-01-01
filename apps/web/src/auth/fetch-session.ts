import { ApiError, type ApiClient, type SessionResponse } from '@family-hub/api-client'
import { AuthFailure } from './auth-failure'
import type { TokenStore } from './token-store'

export type FetchedSession =
  | { outcome: 'ready'; session: SessionResponse }
  | { outcome: 'ended' }
  | { outcome: 'error'; isOffline: boolean }

function isRejectedToken(error: unknown): boolean {
  return error instanceof ApiError && error.status === 401
}

function isExpiredToken(error: unknown): boolean {
  return error instanceof ApiError && error.status === 401 && error.code === 'TOKEN_EXPIRED'
}

function isNetworkFailure(error: unknown): boolean {
  if (error instanceof ApiError) return error.status === null
  return error instanceof AuthFailure && error.kind === 'offline'
}

function failed(error: unknown): FetchedSession {
  if (isRejectedToken(error)) return { outcome: 'ended' }
  return { outcome: 'error', isOffline: isNetworkFailure(error) }
}

function refreshFailed(error: unknown): FetchedSession {
  return error instanceof AuthFailure && error.kind === 'sessionEnded'
    ? { outcome: 'ended' }
    : { outcome: 'error', isOffline: isNetworkFailure(error) }
}

async function retryAfterRefresh(api: ApiClient, tokens: TokenStore): Promise<FetchedSession> {
  try {
    await tokens.refresh()
  } catch (error) {
    return refreshFailed(error)
  }
  try {
    return { outcome: 'ready', session: await api.getSession() }
  } catch (error) {
    return failed(error)
  }
}

export async function fetchSession(api: ApiClient, tokens: TokenStore): Promise<FetchedSession> {
  try {
    return { outcome: 'ready', session: await api.getSession() }
  } catch (error) {
    if (isExpiredToken(error)) return retryAfterRefresh(api, tokens)
    return failed(error)
  }
}
