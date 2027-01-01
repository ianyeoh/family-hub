export const PUBLIC_ROUTES = [
  'GET /api/health',
  'GET /api/invites/{token}',
  'POST /api/invites/{token}/join',
  'POST /api/devices/pairings',
  'GET /api/devices/pairings/{pairingId}',
] as const

export type PublicRoute = (typeof PUBLIC_ROUTES)[number]

function segmentsMatch(pattern: string[], path: string[]): boolean {
  return (
    pattern.length === path.length &&
    pattern.every((part, index) => {
      const actual = path[index]
      return part.startsWith('{') ? actual !== undefined && actual !== '' : part === actual
    })
  )
}

export function isPublicRoute(method: string, path: string): boolean {
  const target = path.split('/')
  return PUBLIC_ROUTES.some((route) => {
    const [routeMethod, routePath] = route.split(' ')
    return routeMethod === method && segmentsMatch((routePath ?? '').split('/'), target)
  })
}
