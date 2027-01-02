import type { ApiClient, SessionResponse } from '@family-hub/api-client'
import { toHouseholdId, toMemberId, type HouseholdResponse } from '@family-hub/core'
import { render } from '@testing-library/react'
import { createMemoryRouter, RouterProvider, type RouteObject } from 'react-router'
import { AppProviders } from '../app-providers'
import type { WebConfig } from '../config/load-web-config'
import { createFakeTokenStore, type FakeTokenStore } from './fake-token-store'

export const HOUSEHOLD_SESSION: SessionResponse = {
  userId: 'u1',
  householdId: 'hh_01JA0000000000000000000000',
  memberId: null,
  role: 'adult',
  permissions: [],
}

export const DEFAULT_HOUSEHOLD: HouseholdResponse = {
  household: {
    id: toHouseholdId('hh_01JA0000000000000000000000'),
    name: 'Smith home',
    homeTz: 'Australia/Sydney',
    weekStartsOn: 1,
    createdAt: '2026-01-01T00:00:00.000Z',
    deleteRequestedAt: null,
    purgeAt: null,
  },
  members: [
    {
      member: {
        id: toMemberId('mem_01JA0000000000000000000000'),
        householdId: toHouseholdId('hh_01JA0000000000000000000000'),
        userId: 'u1',
        role: 'adult',
        createdAt: '2026-01-01T00:00:00.000Z',
        removedAt: null,
      },
      profile: {
        memberId: toMemberId('mem_01JA0000000000000000000000'),
        displayName: 'Ana',
        colour: '#2967bd',
        avatarKey: null,
        hasPin: false,
      },
    },
  ],
}

export const UNUSED_HOUSEHOLD_API: Pick<ApiClient, 'createHousehold' | 'getHousehold'> = {
  createHousehold: () => Promise.reject(new Error('createHousehold not faked')),
  getHousehold: () => Promise.resolve(DEFAULT_HOUSEHOLD),
}

export const TEST_CONFIG: WebConfig = {
  apiBaseUrl: '',
  cognitoUserPoolId: 'us-east-1_test',
  cognitoClientId: 'client',
  signInProviders: [],
  realtimeHttpHost: 'http.example.com',
  realtimeRealtimeHost: 'rt.example.com',
}

export type RenderAppOptions = {
  routes: RouteObject[]
  path: string
  tokens?: FakeTokenStore
  session?: SessionResponse | Error
  config?: WebConfig
  api?: Partial<ApiClient>
}

export function renderApp(options: RenderAppOptions): FakeTokenStore {
  const tokens = options.tokens ?? createFakeTokenStore()
  const session = options.session ?? HOUSEHOLD_SESSION
  const api: ApiClient = {
    getSession: () =>
      session instanceof Error ? Promise.reject(session) : Promise.resolve(session),
    ...UNUSED_HOUSEHOLD_API,
    ...options.api,
  }
  const router = createMemoryRouter(options.routes, { initialEntries: [options.path] })
  render(
    <AppProviders
      config={options.config ?? TEST_CONFIG}
      tokens={tokens}
      api={api}
      clearLocalData={() => Promise.resolve()}
    >
      <RouterProvider router={router} />
    </AppProviders>,
  )
  return tokens
}
