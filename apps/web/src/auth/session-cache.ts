import { parseSession, type SessionResponse } from '@family-hub/api-client'

const SESSION_CACHE_KEY = 'family-hub.last-session'

export function rememberSession(session: SessionResponse): void {
  window.localStorage.setItem(SESSION_CACHE_KEY, JSON.stringify(session))
}

export function recallSession(): SessionResponse | null {
  const stored = window.localStorage.getItem(SESSION_CACHE_KEY)
  if (stored === null) return null
  try {
    return parseSession(JSON.parse(stored))
  } catch {
    return null
  }
}

export function forgetSession(): void {
  window.localStorage.removeItem(SESSION_CACHE_KEY)
}
