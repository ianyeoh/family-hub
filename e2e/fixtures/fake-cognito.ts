import type { Request, Route } from '@playwright/test'
export type FakeUser = 'ok' | 'wrong' | 'locked' | 'newPassword'
export const CLIENT_ID = 'devclientid'
export const USER_POOL_ID = 'us-east-1_devpool'

const TOKEN_LIFETIME_SECONDS = 3600
export const REFRESH_TOKEN = 'refresh-mia'
export const KEY_PREFIX = `CognitoIdentityServiceProvider.${CLIENT_ID}`

function encode(value: unknown): string {
  return Buffer.from(JSON.stringify(value)).toString('base64url')
}

function jwt(payload: Record<string, unknown>): string {
  return `${encode({ alg: 'none' })}.${encode(payload)}.signature`
}

export function cognitoJson(status: number, body: unknown): Parameters<Route['fulfill']>[0] {
  return {
    status,
    contentType: 'application/x-amz-json-1.1',
    body: JSON.stringify(body),
  }
}

export function cognitoError(type: string, message: string): Parameters<Route['fulfill']>[0] {
  return cognitoJson(400, { __type: type, message })
}

export function tokenResult(
  username: string,
  withRefresh: boolean,
): Parameters<Route['fulfill']>[0] {
  const issuedAt = Math.floor(Date.now() / 1000)
  const common = {
    sub: `sub-${username}`,
    iss: `https://cognito-idp.us-east-1.amazonaws.com/${USER_POOL_ID}`,
    iat: issuedAt,
    exp: issuedAt + TOKEN_LIFETIME_SECONDS,
  }
  return cognitoJson(200, {
    AuthenticationResult: {
      AccessToken: jwt({
        ...common,
        username,
        client_id: CLIENT_ID,
        token_use: 'access',
        origin_jti: `o-${username}`,
        jti: `a-${String(issuedAt)}-${String(Math.random())}`,
      }),
      IdToken: jwt({ ...common, 'cognito:username': username, aud: CLIENT_ID, token_use: 'id' }),
      ...(withRefresh ? { RefreshToken: REFRESH_TOKEN } : {}),
      ExpiresIn: TOKEN_LIFETIME_SECONDS,
      TokenType: 'Bearer',
    },
  })
}

export function readParameter(body: Record<string, unknown>, field: string): string {
  const source = body['AuthParameters'] ?? body['ChallengeResponses']
  if (typeof source !== 'object' || source === null) return ''
  const value: unknown = Reflect.get(source, field)
  return typeof value === 'string' ? value : ''
}

export function parseBody(request: Request): Record<string, unknown> {
  const parsed: unknown = JSON.parse(request.postData() ?? '{}')
  return typeof parsed === 'object' && parsed !== null
    ? Object.fromEntries(Object.entries(parsed))
    : {}
}

export function startSignIn(
  users: Record<string, FakeUser>,
  username: string,
): Parameters<Route['fulfill']>[0] {
  const outcome = users[username.toLowerCase()] ?? 'wrong'
  if (outcome === 'wrong')
    return cognitoError('NotAuthorizedException', 'Incorrect username or password.')
  if (outcome === 'locked')
    return cognitoError('NotAuthorizedException', 'Password attempts exceeded')
  return cognitoJson(200, {
    ChallengeName: 'PASSWORD_VERIFIER',
    Session: 'session-1',
    ChallengeParameters: {
      SALT: 'abcdef',
      SECRET_BLOCK: Buffer.from('block').toString('base64'),
      SRP_B: '1234567890abcdef1234567890abcdef1234567890abcdef',
      USERNAME: username,
      USER_ID_FOR_SRP: username,
    },
  })
}

export function answerChallenge(
  users: Record<string, FakeUser>,
  body: Record<string, unknown>,
): Parameters<Route['fulfill']>[0] {
  const username = readParameter(body, 'USERNAME')
  const needsNewPassword =
    users[username.toLowerCase()] === 'newPassword' &&
    body['ChallengeName'] !== 'NEW_PASSWORD_REQUIRED'
  if (!needsNewPassword) return tokenResult(username, true)
  return cognitoJson(200, {
    ChallengeName: 'NEW_PASSWORD_REQUIRED',
    Session: 'session-2',
    ChallengeParameters: { USERNAME: username, requiredAttributes: '[]', userAttributes: '{}' },
  })
}
