import type { ApiClient, SessionResponse } from '@family-hub/api-client'
import { render } from '@testing-library/react'
import { createMemoryRouter, RouterProvider, type RouteObject } from 'react-router'
import { AppProviders } from '../app-providers'
import type { WebConfig } from '../config/load-web-config'
import { createFakeTokenStore, type FakeTokenStore } from './fake-token-store'

export const HOUSEHOLD_SESSION: SessionResponse = {
  userId: 'u1',
  householdId: 'hh_01JA0000000000000000000000',
  memberId: null,
  role: 'admin',
  permissions: [],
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
}

export function renderApp(options: RenderAppOptions): FakeTokenStore {
  const tokens = options.tokens ?? createFakeTokenStore()
  const session = options.session ?? HOUSEHOLD_SESSION
  const api: ApiClient = {
    getSession: () =>
      session instanceof Error ? Promise.reject(session) : Promise.resolve(session),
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
