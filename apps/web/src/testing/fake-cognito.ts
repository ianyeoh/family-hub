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
}

const ISSUER = 'https://cognito-idp.us-east-1.amazonaws.com/us-east-1_test'

function encode(value: unknown): string {
  return btoa(JSON.stringify(value)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')
}

function makeJwt(payload: Record<string, unknown>): string {
  return `${encode({ alg: 'none' })}.${encode(payload)}.signature`
}

function cognitoResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/x-amz-json-1.1' },
  })
}

function cognitoError(type: string, message: string, status = 400): Response {
  return cognitoResponse(status, { __type: type, message })
}

function readBody(init: RequestInit): Record<string, unknown> {
  const parsed: unknown = JSON.parse(typeof init.body === 'string' ? init.body : '{}')
  return typeof parsed === 'object' && parsed !== null
    ? Object.fromEntries(Object.entries(parsed))
    : {}
}

function readTarget(init: RequestInit): string {
  const headers = new Headers(init.headers)
  return headers.get('X-Amz-Target')?.split('.')[1] ?? ''
}

function readAuthParameter(body: Record<string, unknown>, field: string): string {
  const parameters: unknown = body['AuthParameters'] ?? body['ChallengeResponses']
  if (typeof parameters !== 'object' || parameters === null) return ''
  const value: unknown = Reflect.get(parameters, field)
  return typeof value === 'string' ? value : ''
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
  let pendingUsername = ''

  function tokens(username: string, withRefresh: boolean): Response {
    counter += 1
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
        ...(withRefresh ? { RefreshToken: `refresh-${username}` } : {}),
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

  function refresh(): Response {
    if (refreshOutcome === 'revoked')
      return cognitoError('NotAuthorizedException', 'Refresh Token has been revoked')
    if (refreshOutcome === 'unavailable')
      return cognitoError('InternalErrorException', 'Internal error', 500)
    return tokens(pendingUsername || 'mia', false)
  }

  function handle(target: string, body: Record<string, unknown>): Response {
    if (target === 'InitiateAuth') return startSignIn(readAuthParameter(body, 'USERNAME'))
    if (target === 'RespondToAuthChallenge') return respond(body)
    if (target === 'GetTokensFromRefreshToken') return refresh()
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
      return Promise.resolve(handle(target, body))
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
  }
  return fake
}
