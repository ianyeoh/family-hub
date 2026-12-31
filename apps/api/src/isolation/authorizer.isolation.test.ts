import { PUBLIC_ROUTES, isPublicRoute } from '@family-hub/core'
import { describe, expect, it } from 'vitest'
import { createAuthorizer } from '../auth/authorize-request'
import { createFakeTokenVerifier } from '../testing/fake-token-verifier'
import { ROUTE_CASES } from './route-cases'
import type { RouteCase } from './route-case'

const authorizer = createAuthorizer(createFakeTokenVerifier())

async function allowedWithoutToken(routeCase: RouteCase): Promise<boolean> {
  const result = await authorizer({
    rawPath: routeCase.path,
    requestContext: { http: { method: routeCase.method } },
  })
  return result.isAuthorized
}

describe('authorizer isolation', () => {
  it('denies every non-public route without a token', async () => {
    const allowed: string[] = []
    for (const routeCase of ROUTE_CASES.filter((candidate) => candidate.access !== 'public')) {
      if (await allowedWithoutToken(routeCase)) {
        allowed.push(`${routeCase.method} ${routeCase.path}`)
      }
    }

    expect(allowed).toEqual([])
  })

  it('allows exactly the routes with access public', async () => {
    for (const routeCase of ROUTE_CASES) {
      const isPublic = routeCase.access === 'public'

      expect(
        isPublicRoute(routeCase.method, routeCase.path),
        `${routeCase.method} ${routeCase.path}`,
      ).toBe(isPublic)
      expect(await allowedWithoutToken(routeCase)).toBe(isPublic)
    }
  })

  it('lists every public case on the public route list', () => {
    const covered = ROUTE_CASES.filter((routeCase) => routeCase.access === 'public').map(
      (routeCase) => `${routeCase.method} ${routeCase.path}`,
    )

    for (const route of covered) expect(PUBLIC_ROUTES.map(String)).toContain(route)
  })
})
