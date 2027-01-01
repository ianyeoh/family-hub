const FALLBACK_ROUTE = '/'

export function safeReturnRoute(stored: string | null): string {
  if (stored === null) return FALLBACK_ROUTE
  if (!stored.startsWith('/') || stored.startsWith('//') || stored.startsWith('/\\')) {
    return FALLBACK_ROUTE
  }
  return stored
}
