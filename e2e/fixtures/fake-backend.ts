import { createFakeHousehold, type CreateOutcome } from './fake-household'
import type { Page, Request, Route } from '@playwright/test'

export type FakeUser = 'ok' | 'wrong' | 'locked' | 'newPassword'

export type FakeSession = {
  userId: string
  householdId: string | null
  memberId: string | null
  role: 'adult' | null
  permissions: string[]
}

export type FakeBackendOptions = {
  providers: string[]
  users: Record<string, FakeUser>
  session: FakeSession
  createOutcome?: CreateOutcome
}

export type FakeBackend = {
  cognitoTargets: string[]
  requestedPaths: string[]
  sessionStatuses: number[]
  createRequests: unknown[]
  setRefreshOutcome: (outcome: 'ok' | 'revoked') => void
  seedSignedIn: () => Promise<void>
}

export const CLIENT_ID = 'devclientid'
export const USER_POOL_ID = 'us-east-1_devpool'
export const HOUSEHOLD_SESSION: FakeSession = {
  userId: 'sub-mia',
  householdId: 'hh_01JA0000000000000000000000',
  memberId: null,
  role: 'adult',
  permissions: [],
}

const COGNITO_URL = 'https://cognito-idp.us-east-1.amazonaws.com/'
const KEY_PREFIX = `CognitoIdentityServiceProvider.${CLIENT_ID}`
const TOKEN_LIFETIME_SECONDS = 3600
const REFRESH_TOKEN = 'refresh-mia'

function encode(value: unknown): string {
  return Buffer.from(JSON.stringify(value)).toString('base64url')
}

function jwt(payload: Record<string, unknown>): string {
  return `${encode({ alg: 'none' })}.${encode(payload)}.signature`
}

function cognitoJson(status: number, body: unknown): Parameters<Route['fulfill']>[0] {
  return {
    status,
    contentType: 'application/x-amz-json-1.1',
    body: JSON.stringify(body),
  }
}

function cognitoError(type: string, message: string): Parameters<Route['fulfill']>[0] {
  return cognitoJson(400, { __type: type, message })
}

function tokenResult(username: string, withRefresh: boolean): Parameters<Route['fulfill']>[0] {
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

function readParameter(body: Record<string, unknown>, field: string): string {
  const source = body['AuthParameters'] ?? body['ChallengeResponses']
  if (typeof source !== 'object' || source === null) return ''
  const value: unknown = Reflect.get(source, field)
  return typeof value === 'string' ? value : ''
}

function parseBody(request: Request): Record<string, unknown> {
  const parsed: unknown = JSON.parse(request.postData() ?? '{}')
  return typeof parsed === 'object' && parsed !== null
    ? Object.fromEntries(Object.entries(parsed))
    : {}
}

function startSignIn(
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

function answerChallenge(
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

export async function installFakeBackend(
  page: Page,
  options: FakeBackendOptions,
): Promise<FakeBackend> {
  const backend: FakeBackend = {
    cognitoTargets: [],
    requestedPaths: [],
    sessionStatuses: [],
    createRequests: [],
    setRefreshOutcome: () => undefined,
    seedSignedIn: () => Promise.resolve(),
  }
  const household = createFakeHousehold(options.session, options.createOutcome ?? 'ok')
  let refreshOutcome: 'ok' | 'revoked' = 'ok'
  backend.setRefreshOutcome = (outcome): void => {
    refreshOutcome = outcome
  }
  backend.seedSignedIn = async (): Promise<void> => {
    await page.addInitScript(
      ({ prefix, refreshToken }) => {
        if (localStorage.getItem(`${prefix}.LastAuthUser`) !== null) return
        if (sessionStorage.getItem('e2e.signed-out') !== null) return
        localStorage.setItem(`${prefix}.LastAuthUser`, 'mia')
        localStorage.setItem(`${prefix}.mia.refreshToken`, refreshToken)
      },
      { prefix: KEY_PREFIX, refreshToken: REFRESH_TOKEN },
    )
  }

  page.on('request', (request) => {
    backend.requestedPaths.push(new URL(request.url()).pathname)
  })

  await page.route('**/config.json', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        apiBaseUrl: '',
        cognitoUserPoolId: USER_POOL_ID,
        cognitoClientId: CLIENT_ID,
        signInProviders: options.providers,
        realtimeHttpHost: 'http.example.com',
        realtimeRealtimeHost: 'rt.example.com',
      }),
    }),
  )

  await page.route(COGNITO_URL, (route) => {
    const request = route.request()
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204 })
    const target = (request.headers()['x-amz-target'] ?? '').split('.')[1] ?? ''
    backend.cognitoTargets.push(target)
    const body = parseBody(request)
    if (target === 'InitiateAuth') {
      return route.fulfill(startSignIn(options.users, readParameter(body, 'USERNAME')))
    }
    if (target === 'RespondToAuthChallenge')
      return route.fulfill(answerChallenge(options.users, body))
    if (target === 'GetTokensFromRefreshToken') {
      return route.fulfill(
        refreshOutcome === 'revoked'
          ? cognitoError('NotAuthorizedException', 'Refresh Token has been revoked')
          : tokenResult('mia', false),
      )
    }
    return route.fulfill(cognitoJson(200, {}))
  })

  await page.route('**/api/session', (route) => {
    backend.sessionStatuses.push(200)
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(household.session()),
    })
  })
  await household.install(page)
  backend.createRequests = household.createRequests

  return backend
}
