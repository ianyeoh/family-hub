import {
  cognitoError,
  cognitoResponse,
  ISSUER,
  makeJwt,
  readAuthParameter,
  readBody,
  readTarget,
} from './fake-cognito-wire'

export type FakeUserOutcome =
  'ok' | 'wrong' | 'locked' | 'newPassword' | 'tempExpired' | 'unavailable'

export type FakeCognitoRequest = { target: string; body: Record<string, unknown> }

export type FakeCognito = {
  fetch: (url: string, init: RequestInit) => Promise<Response>
  requests: FakeCognitoRequest[]
  setRefresh: (outcome: 'ok' | 'revoked' | 'offline' | 'unavailable') => void
  setRevoke: (outcome: 'ok' | 'offline') => void
  setChangePassword: (outcome: 'ok' | 'wrong') => void
  setAccessTtlSeconds: (seconds: number) => void
  rotateRefreshTokens: () => void
  holdRefreshResponses: (count: number) => void
  releaseRefreshResponse: (index: number) => void
}

export function createFakeCognito(
  users: Record<string, FakeUserOutcome>,
  nowSeconds: () => number,
): FakeCognito {
  const requests: FakeCognitoRequest[] = []
  let refreshOutcome: 'ok' | 'revoked' | 'offline' | 'unavailable' = 'ok'
  let revokeOutcome: 'ok' | 'offline' = 'ok'
  let changePasswordOutcome: 'ok' | 'wrong' = 'ok'
  let accessTtlSeconds = 3600
  let counter = 0
  let rotating = false
  let holdCount = 0
  let currentRefresh = ''
  let rotations = 0
  const held: (() => void)[] = []
  let pendingUsername = ''

  function tokens(
    username: string,
    withRefresh: boolean,
    refreshToken = `refresh-${username}`,
  ): Response {
    counter += 1
    if (withRefresh) currentRefresh = refreshToken
    const issuedAt = nowSeconds()
    const common = {
      sub: `sub-${username}`,
      iss: ISSUER,
      iat: issuedAt,
      exp: issuedAt + accessTtlSeconds,
    }
    return cognitoResponse(200, {
      AuthenticationResult: {
        AccessToken: makeJwt({
          ...common,
          username,
          client_id: 'client',
          token_use: 'access',
          origin_jti: `o-${username}`,
          jti: `a${String(counter)}`,
        }),
        IdToken: makeJwt({
          ...common,
          'cognito:username': username,
          aud: 'client',
          token_use: 'id',
        }),
        ...(withRefresh ? { RefreshToken: refreshToken } : {}),
        ExpiresIn: accessTtlSeconds,
        TokenType: 'Bearer',
      },
    })
  }

  function startSignIn(username: string): Response {
    const outcome = users[username.toLowerCase()] ?? 'wrong'
    pendingUsername = username
    if (outcome === 'wrong')
      return cognitoError('NotAuthorizedException', 'Incorrect username or password.')
    if (outcome === 'locked')
      return cognitoError('NotAuthorizedException', 'Password attempts exceeded')
    if (outcome === 'unavailable')
      return cognitoError('InternalErrorException', 'Internal error', 500)
    if (outcome === 'tempExpired') {
      return cognitoError(
        'NotAuthorizedException',
        'Temporary password has expired and must be reset by an administrator.',
      )
    }
    return cognitoResponse(200, {
      ChallengeName: 'PASSWORD_VERIFIER',
      Session: 'session-1',
      ChallengeParameters: {
        SALT: 'abcdef',
        SECRET_BLOCK: btoa('block'),
        SRP_B: '1234567890abcdef1234567890abcdef1234567890abcdef',
        USERNAME: username,
        USER_ID_FOR_SRP: username,
      },
    })
  }

  function respond(body: Record<string, unknown>): Response {
    const username = readAuthParameter(body, 'USERNAME') || pendingUsername
    if (body['ChallengeName'] === 'NEW_PASSWORD_REQUIRED') return tokens(username, true)
    if (users[username.toLowerCase()] === 'newPassword') {
      return cognitoResponse(200, {
        ChallengeName: 'NEW_PASSWORD_REQUIRED',
        Session: 'session-2',
        ChallengeParameters: { USERNAME: username, requiredAttributes: '[]', userAttributes: '{}' },
      })
    }
    return tokens(username, true)
  }

  function refresh(body: Record<string, unknown>): Response {
    if (refreshOutcome === 'revoked')
      return cognitoError('NotAuthorizedException', 'Refresh Token has been revoked')
    if (refreshOutcome === 'unavailable')
      return cognitoError('InternalErrorException', 'Internal error', 500)
    const username = pendingUsername || 'mia'
    if (!rotating) return tokens(username, false)
    if (body['RefreshToken'] !== currentRefresh)
      return cognitoError('NotAuthorizedException', 'Refresh Token has been revoked')
    rotations += 1
    return tokens(username, true, `refresh-${username}-${String(rotations)}`)
  }

  function handle(target: string, body: Record<string, unknown>): Response {
    if (target === 'InitiateAuth') return startSignIn(readAuthParameter(body, 'USERNAME'))
    if (target === 'RespondToAuthChallenge') return respond(body)
    if (target === 'GetTokensFromRefreshToken') return refresh(body)
    if (target === 'ChangePassword') {
      return changePasswordOutcome === 'wrong'
        ? cognitoError('NotAuthorizedException', 'Incorrect username or password.')
        : cognitoResponse(200, {})
    }
    return cognitoResponse(200, {})
  }

  const fake: FakeCognito = {
    requests,
    fetch: (_url, init) => {
      const target = readTarget(init)
      const body = readBody(init)
      requests.push({ target, body })
      if (target === 'GetTokensFromRefreshToken' && refreshOutcome === 'offline') {
        return Promise.reject(new TypeError('Failed to fetch'))
      }
      if (target === 'RevokeToken' && revokeOutcome === 'offline') {
        return Promise.reject(new TypeError('Failed to fetch'))
      }
      const response = handle(target, body)
      if (target === 'GetTokensFromRefreshToken' && holdCount > 0) {
        holdCount -= 1
        return new Promise((resolve) => {
          held.push(() => {
            resolve(response)
          })
        })
      }
      return Promise.resolve(response)
    },
    setRefresh: (outcome) => {
      refreshOutcome = outcome
    },
    setRevoke: (outcome) => {
      revokeOutcome = outcome
    },
    setChangePassword: (outcome) => {
      changePasswordOutcome = outcome
    },
    setAccessTtlSeconds: (seconds) => {
      accessTtlSeconds = seconds
    },
    rotateRefreshTokens: () => {
      rotating = true
    },
    holdRefreshResponses: (count) => {
      holdCount = count
    },
    releaseRefreshResponse: (index) => {
      held[index]?.()
    },
  }
  return fake
}
