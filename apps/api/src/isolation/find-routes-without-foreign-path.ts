import type { RegisteredRoute } from './find-routes-without-case'
import type { RouteCase } from './route-case'
import { samePath } from './same-path'

export function findRoutesWithoutForeignPath(
  routes: readonly RegisteredRoute[],
  cases: readonly RouteCase[],
): string[] {
  return routes
    .filter((route) => route.path.includes(':'))
    .filter((route) =>
      cases
        .filter(
          (routeCase) => routeCase.method === route.method && samePath(route.path, routeCase.path),
        )
        .some((routeCase) => routeCase.foreignPath === undefined),
    )
    .map((route) => `${route.method} ${route.path} has no foreignPath`)
}
