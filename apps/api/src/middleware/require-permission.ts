import { AppError, type Permission } from '@family-hub/core'
import type { MiddlewareHandler } from 'hono'
import type { AppEnv } from '../app-env'

export function requirePermission(permission: Permission): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const session = c.get('session')
    if (session === undefined) throw new AppError('UNAUTHENTICATED')
    if (!session.permissions.includes(permission)) throw new AppError('FORBIDDEN')
    await next()
  }
}
