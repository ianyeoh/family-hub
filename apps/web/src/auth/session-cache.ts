import { parseSession, type SessionResponse } from '@family-hub/api-client'

const SESSION_CACHE_KEY = 'family-hub.last-session'

export function rememberSession(userId: string, session: SessionResponse): void {
  window.localStorage.setItem(SESSION_CACHE_KEY, JSON.stringify({ userId, session }))
}

export function recallSession(userId: string): SessionResponse | null {
  const stored = window.localStorage.getItem(SESSION_CACHE_KEY)
  if (stored === null) return null
  try {
    const parsed: unknown = JSON.parse(stored)
    const owner: unknown =
      typeof parsed === 'object' && parsed !== null ? Reflect.get(parsed, 'userId') : null
    const session: unknown =
      typeof parsed === 'object' && parsed !== null ? Reflect.get(parsed, 'session') : null
    return owner === userId ? parseSession(session) : null
  } catch {
    return null
  }
}

export function forgetSession(): void {
  window.localStorage.removeItem(SESSION_CACHE_KEY)
}
