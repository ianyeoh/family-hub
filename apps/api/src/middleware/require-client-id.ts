import { AppError, isEntityId, isPublicRoute } from '@family-hub/core'
import type { MiddlewareHandler } from 'hono'
import type { AppEnv } from '../app-env'

const CLIENT_ID_HEADER = 'X-Client-Id'

export function requireClientId(): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    if (!isPublicRoute(c.req.method, c.req.path)) {
      const value = c.req.header(CLIENT_ID_HEADER)
      if (value === undefined || !isEntityId('cli', value)) {
        throw new AppError('VALIDATION_FAILED', [
          { path: CLIENT_ID_HEADER, issue: value === undefined ? 'missing' : 'malformed' },
        ])
      }
    }
    await next()
  }
}
