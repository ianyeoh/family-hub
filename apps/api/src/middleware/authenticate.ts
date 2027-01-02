import { AppError, isPublicRoute, permissionsForRole, type Session } from '@family-hub/core'
import { UnknownRoleError, findMembershipByUserId, type DbContext } from '@family-hub/db'
import type { MiddlewareHandler } from 'hono'
import type { AppEnv } from '../app-env'
import { readBearerToken } from '../auth/bearer-token'
import type { TokenVerifier } from '../auth/token-verifier'

export interface AuthenticateDependencies {
  tokenVerifier: TokenVerifier
  dbContext: DbContext
}

export function authenticate(dependencies: AuthenticateDependencies): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    if (isPublicRoute(c.req.method, c.req.path)) {
      await next()
      return
    }
    const token = readBearerToken(c.req.header('Authorization'))
    if (token === null) throw new AppError('UNAUTHENTICATED')
    const { sub, username } = await dependencies.tokenVerifier.verify(token)
    const membership = await findMembershipByUserId(dependencies.dbContext, sub).catch(
      (error: unknown) => {
        if (error instanceof UnknownRoleError)
          c.set('errorCause', `unknown role, member ${error.memberId}`)
        throw error
      },
    )
    const session: Session =
      membership === null
        ? { userId: sub, householdId: null, memberId: null, role: null, permissions: [] }
        : { userId: sub, ...membership, permissions: permissionsForRole(membership.role) }
    c.set('session', session)
    c.set('username', username)
    await next()
  }
}
