import { permissionsForRole, type Session } from '@family-hub/core'
import { Hono } from 'hono'
import { describe, expect, it } from 'vitest'
import type { AppEnv } from '../app-env'
import { onError } from './error-handler'
import { requestContext } from './request-context'
import { requirePermission } from './require-permission'

function build(permissions: Session['permissions']): Hono<AppEnv> {
  const app = new Hono<AppEnv>()
  app.use(
    '*',
    requestContext(() => undefined, 'error'),
  )
  app.use('*', async (c, next) => {
    c.set('session', { userId: 'u', householdId: null, memberId: null, role: null, permissions })
    await next()
  })
  app.get('/invite', requirePermission('member:invite'), (c) => c.text('ok'))
  app.onError(onError)
  return app
}

describe('requirePermission', () => {
  it('returns FORBIDDEN when the session lacks the permission', async () => {
    const response = await build(permissionsForRole('member')).request('/invite')

    expect(response.status).toBe(403)
    expect(await response.json()).toMatchObject({ error: { code: 'FORBIDDEN' } })
  })

  it('passes when the session holds the permission', async () => {
    expect((await build(permissionsForRole('admin')).request('/invite')).status).toBe(200)
  })
})
