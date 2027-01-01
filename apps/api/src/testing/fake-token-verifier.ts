import { AppError } from '@family-hub/core'
import type { TokenVerifier } from '../auth/token-verifier'

const PREFIX = 'test-token-'
const EXPIRED = `${PREFIX}expired`

export function createFakeTokenVerifier(): TokenVerifier {
  return {
    verify(token): Promise<{ sub: string }> {
      if (token === EXPIRED) return Promise.reject(new AppError('TOKEN_EXPIRED'))
      if (token.startsWith(PREFIX) && token.length > PREFIX.length) {
        return Promise.resolve({ sub: token.slice(PREFIX.length) })
      }
      return Promise.reject(new AppError('UNAUTHENTICATED'))
    },
  }
}
