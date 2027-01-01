import type { RouteCase } from './route-case'

export const ROUTE_CASES: RouteCase[] = [
  { method: 'GET', path: '/api/health', access: 'public' },
  { method: 'GET', path: '/api/session', access: 'user' },
]
