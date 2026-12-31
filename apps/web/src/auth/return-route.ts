import { safeReturnRoute } from '@family-hub/core'

const RETURN_ROUTE_KEY = 'family-hub.return-route'

export function rememberReturnRoute(route: string): void {
  window.sessionStorage.setItem(RETURN_ROUTE_KEY, route)
}

export function takeReturnRoute(): string | null {
  const stored = window.sessionStorage.getItem(RETURN_ROUTE_KEY)
  window.sessionStorage.removeItem(RETURN_ROUTE_KEY)
  return stored === null ? null : safeReturnRoute(stored)
}
