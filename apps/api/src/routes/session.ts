import { AppError } from '@family-hub/core'
import { Hono } from 'hono'
import type { AppEnv } from '../app-env'

export const sessionRoutes = new Hono<AppEnv>()

sessionRoutes.get('/session', (c) => {
  const session = c.get('session')
  if (session === undefined) throw new AppError('UNAUTHENTICATED')
  return c.json(session)
})
