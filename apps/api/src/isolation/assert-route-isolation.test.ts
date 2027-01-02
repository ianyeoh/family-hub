import { describe, expect, it } from 'vitest'
import { routeIsolationChecks } from './assert-route-isolation'
import { createLeakyApp } from './fixtures/leaky-app'
import { createIsolationHarness } from './isolation-harness'
import type { RouteCase } from './route-case'

const harness = await createIsolationHarness((world) => createLeakyApp(world.a.householdId))

async function failedChecks(routeCase: RouteCase): Promise<string[]> {
  const failed: string[] = []
  for (const check of routeIsolationChecks(routeCase, harness)) {
    await check.run().catch(() => failed.push(check.name))
  }
  return failed
}

describe('assertRouteIsolation', () => {
  it('fails when a route returns another household id', async () => {
    const failed = await failedChecks({
      method: 'GET',
      path: '/api/leak',
      access: { permission: 'household:read' },
    })

    expect(failed).toContain('does not return an id of another household')
  })

  it('fails when a user route returns another household id', async () => {
    const failed = await failedChecks({ method: 'GET', path: '/api/leak', access: 'user' })

    expect(failed).toContain('does not return an id of another household')
  })

  it('fails when a route answers a wrong role with 200', async () => {
    const failed = await failedChecks({
      method: 'GET',
      path: '/api/open',
      access: { permission: 'member:invite' },
    })

    expect(failed).toContain('denies the member role')
    expect(failed).toContain('denies a stored role the server does not know')
  })

  it('fails when the foreign path answers 200', async () => {
    const failed = await failedChecks({
      method: 'GET',
      path: '/api/open',
      access: { permission: 'household:read' },
      foreignPath: '/api/open/foreign',
    })

    expect(failed).toContain('answers NOT_FOUND on the foreign path for the admin of household B')
    expect(failed).toContain('answers NOT_FOUND on the foreign path for the member of household B')
  })

  it('does not fail the roles that hold the permission', async () => {
    const failed = await failedChecks({
      method: 'GET',
      path: '/api/open',
      access: { permission: 'household:read' },
    })

    expect(failed).not.toContain('denies the member role')
    expect(failed).not.toContain('allows the member of household A')
  })
})
