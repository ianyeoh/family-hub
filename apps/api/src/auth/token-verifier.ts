import { AppError } from '@family-hub/core'
import { CognitoJwtVerifier } from 'aws-jwt-verify'
import { JwtExpiredError } from 'aws-jwt-verify/error'
import type { Jwks } from 'aws-jwt-verify/jwk'

export interface VerifiedToken {
  sub: string
  username: string
}

export interface TokenVerifier {
  verify(token: string): Promise<VerifiedToken>
}

export interface CognitoVerifierConfig {
  userPoolId: string
  userPoolClientId: string
  jwks?: Jwks
}

export function createCognitoTokenVerifier(config: CognitoVerifierConfig): TokenVerifier {
  const verifier = CognitoJwtVerifier.create({
    userPoolId: config.userPoolId,
    clientId: config.userPoolClientId,
    tokenUse: 'access',
  })
  if (config.jwks !== undefined) verifier.cacheJwks(config.jwks)
  return {
    async verify(token): Promise<VerifiedToken> {
      try {
        const payload = await verifier.verify(token)
        return { sub: payload.sub, username: payload.username }
      } catch (error) {
        throw new AppError(error instanceof JwtExpiredError ? 'TOKEN_EXPIRED' : 'UNAUTHENTICATED')
      }
    },
  }
}
