import { AppError } from '@family-hub/core'
import { CognitoJwtVerifier } from 'aws-jwt-verify'
import { JwtExpiredError } from 'aws-jwt-verify/error'

export interface TokenVerifier {
  verify(token: string): Promise<{ sub: string }>
}

export interface CognitoVerifierConfig {
  userPoolId: string
  userPoolClientId: string
}

export function createCognitoTokenVerifier(config: CognitoVerifierConfig): TokenVerifier {
  const verifier = CognitoJwtVerifier.create({
    userPoolId: config.userPoolId,
    clientId: config.userPoolClientId,
    tokenUse: 'access',
  })
  return {
    async verify(token): Promise<{ sub: string }> {
      try {
        const payload = await verifier.verify(token)
        return { sub: payload.sub }
      } catch (error) {
        throw new AppError(error instanceof JwtExpiredError ? 'TOKEN_EXPIRED' : 'UNAUTHENTICATED')
      }
    },
  }
}
