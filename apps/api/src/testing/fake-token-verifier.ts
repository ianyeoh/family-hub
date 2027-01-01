import { AppError } from '@family-hub/core'
import type { TokenVerifier, VerifiedToken } from '../auth/token-verifier'

const PREFIX = 'test-token-'
const EXPIRED = `${PREFIX}expired`

export function createFakeTokenVerifier(): TokenVerifier {
  return {
    verify(token): Promise<VerifiedToken> {
      if (token === EXPIRED) return Promise.reject(new AppError('TOKEN_EXPIRED'))
      if (token.startsWith(PREFIX) && token.length > PREFIX.length) {
        const [sub = '', username = sub] = token.slice(PREFIX.length).split('~')
        return Promise.resolve({ sub, username })
      }
      return Promise.reject(new AppError('UNAUTHENTICATED'))
    },
  }
}
