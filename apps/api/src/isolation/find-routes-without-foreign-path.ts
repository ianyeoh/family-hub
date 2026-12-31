import type { RouteCase } from './route-case'
import type { RegisteredRoute } from './find-routes-without-case'

export function findRoutesWithoutForeignPath(
  _routes: readonly RegisteredRoute[],
  _cases: readonly RouteCase[],
): string[] {
  return []
}
