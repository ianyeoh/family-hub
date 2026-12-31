import type { RouteCase } from './route-case'

export interface RegisteredRoute {
  method: string
  path: string
}

function samePath(registered: string, requested: string): boolean {
  const left = registered.split('/')
  const right = requested.split('/')
  return (
    left.length === right.length &&
    left.every((segment, index) => segment.startsWith(':') || segment === right[index])
  )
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
