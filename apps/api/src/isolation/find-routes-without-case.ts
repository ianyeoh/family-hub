import type { RouteCase } from './route-case'
import { samePath } from './same-path'

export interface RegisteredRoute {
  method: string
  path: string
}

export function findRoutesWithoutCase(
  routes: readonly RegisteredRoute[],
  cases: readonly RouteCase[],
): string[] {
  return routes
    .filter((route) => route.method !== 'ALL')
    .filter(
      (route) =>
        !cases.some(
          (routeCase) => routeCase.method === route.method && samePath(route.path, routeCase.path),
        ),
    )
    .map((route) => `${route.method} ${route.path} has no isolation case`)
}
