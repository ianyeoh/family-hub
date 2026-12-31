import { createAuthorizer } from '../auth/authorize-request'
import { createCognitoTokenVerifier } from '../auth/token-verifier'
import { loadAuthorizerConfig } from '../config/load-api-config'

export const handler = createAuthorizer(
  createCognitoTokenVerifier(loadAuthorizerConfig(process.env)),
)
