import { isPublicRoute } from '@family-hub/core'
import { isWellFormedDeviceHeader, readBearerToken } from './bearer-token'
import type { TokenVerifier } from './token-verifier'

export interface AuthorizerEvent {
  rawPath: string
  headers?: Record<string, string | undefined>
  requestContext: { http: { method: string } }
}

export interface AuthorizerResult {
  isAuthorized: boolean
}

export type Authorizer = (event: AuthorizerEvent) => Promise<AuthorizerResult>

async function hasValidBearer(
  verifier: TokenVerifier,
  header: string | undefined,
): Promise<boolean> {
  const token = readBearerToken(header)
  if (token === null) return false
  return verifier.verify(token).then(
    () => true,
    () => false,
  )
}

export function createAuthorizer(verifier: TokenVerifier): Authorizer {
  return async (event) => {
    if (isPublicRoute(event.requestContext.http.method, event.rawPath)) {
      return { isAuthorized: true }
    }
    const header = event.headers?.['authorization']
    const allowed = isWellFormedDeviceHeader(header) || (await hasValidBearer(verifier, header))
    return { isAuthorized: allowed }
  }
}
