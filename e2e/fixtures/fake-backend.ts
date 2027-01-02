import { createFakeHousehold, type CreateOutcome } from './fake-household'
import type { Page } from '@playwright/test'
import {
  answerChallenge,
  CLIENT_ID,
  cognitoError,
  cognitoJson,
  type FakeUser,
  USER_POOL_ID,
  KEY_PREFIX,
  parseBody,
  readParameter,
  REFRESH_TOKEN,
  startSignIn,
  tokenResult,
} from './fake-cognito'

export type FakeSession = {
  userId: string
  householdId: string | null
  memberId: string | null
  role: 'admin' | null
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

export const HOUSEHOLD_SESSION: FakeSession = {
  userId: 'sub-mia',
  householdId: 'hh_01JA0000000000000000000000',
  memberId: null,
  role: 'admin',
  permissions: [],
}

const COGNITO_URL = 'https://cognito-idp.us-east-1.amazonaws.com/'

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

export { CLIENT_ID, USER_POOL_ID, type FakeUser }
