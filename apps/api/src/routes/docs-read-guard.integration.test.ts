import { toHouseholdId, toMemberId, type Session } from '@family-hub/core'
import { Hono } from 'hono'
import { describe, expect, it } from 'vitest'
import type { AppEnv } from '../app-env'
import { seedHousehold } from '../isolation/two-households'
import { onError } from '../middleware/error-handler'
import { createTestDb } from '../testing/create-test-db'
import { errorOf } from '../testing/docs-request'
import { docsReadRoutes } from './docs-read'

const db = await createTestDb()
const household = await seedHousehold(db, 'read-guard')

function appWith(permissions: Session['permissions']): Hono<AppEnv> {
  const app = new Hono<AppEnv>()
  app.use('*', async (c, next) => {
    c.set('requestId', 'req_test')
    c.set('session', {
      userId: 'read-guard',
      householdId: toHouseholdId(household.householdId),
      memberId: toMemberId(household.memberIds.admin ?? ''),
      role: 'member',
      permissions,
    })
    await next()
  })
  app.route('/api', docsReadRoutes({ dbContext: db }))
  app.onError(onError)
  return app
}

describe('C2 catch-up read permissions', () => {
  it.each([
    ['/api/docs/cal', ['list:read']],
    ['/api/docs/cal/updates?after=0', ['list:read']],
    [`/api/docs/${household.listId}`, ['event:read']],
    [`/api/docs/${household.listId}/updates?after=0`, ['event:read']],
  ] as const)('returns 403 FORBIDDEN on %s without the read permission', async (path, held) => {
    const response = await appWith([...held]).request(path)

    expect(response.status).toBe(403)
    expect((await errorOf(response)).code).toBe('FORBIDDEN')
  })

  it('returns the calendar state to a principal holding event:read', async () => {
    const response = await appWith(['event:read']).request('/api/docs/cal')

    expect(response.status).toBe(200)
  })
})
