import { getInviteStatus, type Clock, type InvitePreviewResponse } from '@family-hub/core'
import { getHousehold, type DbContext } from '@family-hub/db'
import { Hono } from 'hono'
import type { AppEnv } from '../app-env'
import { loadInvite } from '../invites/load-invite'

export function invitePreviewRoutes(dependencies: {
  dbContext: DbContext
  clock: Clock
}): Hono<AppEnv> {
  const routes = new Hono<AppEnv>()
  routes.get('/invites/:token', async (c) => {
    const invite = await loadInvite(dependencies.dbContext, c.req.param('token'))
    const household =
      invite.kind === 'found' || invite.householdId === null
        ? null
        : await getHousehold(dependencies.dbContext, invite.householdId)
    const body: InvitePreviewResponse = {
      kind: invite.kind,
      householdName: household?.name ?? null,
      status: getInviteStatus(invite, dependencies.clock.now()),
      expiresAt: invite.expiresAt,
    }
    c.header('Cache-Control', 'no-store')
    return c.json(body)
  })
  return routes
}
