import {
  ErrorResponseSchema,
  ROLES,
  permissionsForRole,
  type ErrorCode,
  type Permission,
  type Role,
} from '@family-hub/core'
import { describe, expect, it } from 'vitest'
import { CLIENT_ID } from '../testing/test-app'
import type { IsolationHarness } from './isolation-harness'
import type { RouteCase } from './route-case'

export interface IsolationCheck {
  name: string
  run: () => Promise<void>
}

async function send(
  harness: IsolationHarness,
  routeCase: RouteCase,
  path: string,
  token?: string,
): Promise<Response> {
  const headers: Record<string, string> = { 'X-Client-Id': CLIENT_ID }
  if (token !== undefined) headers['Authorization'] = `Bearer ${token}`
  const init: RequestInit = { method: routeCase.method, headers }
  if (routeCase.body !== undefined) {
    headers['Content-Type'] = 'application/json'
    const { body } = routeCase
    init.body = JSON.stringify(typeof body === 'function' ? body() : body)
  }
  return await harness.app.request(path, init)
}

async function expectError(response: Response, status: number, code: ErrorCode): Promise<void> {
  const text = await response.text()
  expect(response.status, text).toBe(status)
  const parsed = ErrorResponseSchema.parse(JSON.parse(text))
  expect(parsed.error.code).toBe(code)
}

function noTokenCheck(harness: IsolationHarness, routeCase: RouteCase): IsolationCheck {
  return {
    name: 'denies a request without a token',
    run: async (): Promise<void> => {
      await expectError(await send(harness, routeCase, routeCase.path), 401, 'UNAUTHENTICATED')
    },
  }
}

function invalidTokenCheck(harness: IsolationHarness, routeCase: RouteCase): IsolationCheck {
  return {
    name: 'denies an invalid token',
    run: async (): Promise<void> => {
      const response = await send(harness, routeCase, routeCase.path, 'invalid')
      await expectError(response, 401, 'UNAUTHENTICATED')
    },
  }
}

function leakCheck(harness: IsolationHarness, routeCase: RouteCase): IsolationCheck {
  return {
    name: 'does not return an id of another household',
    run: async (): Promise<void> => {
      const { world } = harness
      const response = await send(harness, routeCase, routeCase.path, world.b.tokens.admin)
      const body = await response.text()
      const leaked = world.householdAIds.filter((id) => body.includes(id))
      expect(leaked).toEqual([])
    },
  }
}

function holdsPermission(role: Role, permission: Permission): boolean {
  return permissionsForRole(role).some((held) => held === permission)
}

function roleChecks(
  harness: IsolationHarness,
  routeCase: RouteCase,
  permission: Permission,
): IsolationCheck[] {
  const { world } = harness
  return ROLES.map((role) => {
    return holdsPermission(role, permission)
      ? {
          name: `allows the ${role} of household A`,
          run: async (): Promise<void> => {
            const response = await send(harness, routeCase, routeCase.path, world.a.tokens[role])
            expect(response.status, await response.text()).toBeLessThan(400)
          },
        }
      : {
          name: `denies the ${role} role`,
          run: async (): Promise<void> => {
            const response = await send(harness, routeCase, routeCase.path, world.a.tokens[role])
            await expectError(response, 403, 'FORBIDDEN')
          },
        }
  })
}

function permissionChecks(
  harness: IsolationHarness,
  routeCase: RouteCase,
  permission: Permission,
): IsolationCheck[] {
  const { world } = harness
  const checks: IsolationCheck[] = [
    noTokenCheck(harness, routeCase),
    ...roleChecks(harness, routeCase, permission),
    {
      name: 'denies a stored role the server does not know',
      run: async (): Promise<void> => {
        const response = await send(harness, routeCase, routeCase.path, world.retiredToken)
        await expectError(response, 403, 'FORBIDDEN')
      },
    },
    {
      name: 'denies a login without a household',
      run: async (): Promise<void> => {
        const response = await send(harness, routeCase, routeCase.path, world.nobodyToken)
        await expectError(response, 403, 'FORBIDDEN')
      },
    },
    leakCheck(harness, routeCase),
  ]
  if (routeCase.foreignPath !== undefined) {
    const foreignPath = routeCase.foreignPath
    for (const role of ROLES.filter((held) => holdsPermission(held, permission))) {
      checks.push({
        name: `answers NOT_FOUND on the foreign path for the ${role} of household B`,
        run: async (): Promise<void> => {
          const response = await send(harness, routeCase, foreignPath, world.b.tokens[role])
          await expectError(response, 404, routeCase.foreignCode ?? 'NOT_FOUND')
        },
      })
    }
  }
  return checks
}

export function routeIsolationChecks(
  routeCase: RouteCase,
  harness: IsolationHarness,
): IsolationCheck[] {
  if (routeCase.access === 'public') {
    return [
      {
        name: 'answers without a token',
        run: async (): Promise<void> => {
          const response = await send(harness, routeCase, routeCase.path)
          expect(response.status).toBe(200)
        },
      },
    ]
  }
  if (routeCase.access === 'user')
    return [
      noTokenCheck(harness, routeCase),
      invalidTokenCheck(harness, routeCase),
      leakCheck(harness, routeCase),
    ]
  return permissionChecks(harness, routeCase, routeCase.access.permission)
}

export function assertRouteIsolation(routeCase: RouteCase, harness: IsolationHarness): void {
  describe(`${routeCase.method} ${routeCase.path}`, () => {
    for (const check of routeIsolationChecks(routeCase, harness)) {
      it(check.name, check.run)
    }
  })
}
