import { cleanup, render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { appRoutes } from './routes'
import { createFakeTokenStore } from './testing/fake-token-store'
import { HOUSEHOLD_SESSION, renderApp } from './testing/render-app'

function signedInTokens(): ReturnType<typeof createFakeTokenStore> {
  const tokens = createFakeTokenStore()
  tokens.restoreOutcome = 'signedIn'
  return tokens
}

async function renderAt(path: string): Promise<void> {
  renderApp({ routes: appRoutes, path, tokens: signedInTokens() })
  await screen.findByRole('heading', { level: 1 })
}

describe('F1 app shell', () => {
  afterEach(cleanup)

  it('shows one h1 with the household name when the root route renders', async () => {
    await renderAt('/')

    const headings = screen.getAllByRole('heading', { level: 1 })
    expect(headings).toHaveLength(1)
    expect(headings[0]?.textContent).toBe('Smith home')
  })

  it('shows the Today and Settings links when the root route renders', async () => {
    await renderAt('/')

    expect(screen.getByRole('link', { name: 'Today' }).getAttribute('href')).toBe('/')
    expect(screen.getByRole('link', { name: 'Settings' }).getAttribute('href')).toBe('/settings')
  })
})

describe('FH-41 route guard', () => {
  afterEach(cleanup)

  it('shows the sign-in screen on any route when there is no session', async () => {
    renderApp({ routes: appRoutes, path: '/settings' })

    expect(await screen.findByRole('heading', { name: 'Sign in to Family Hub' })).toBeTruthy()
    expect(screen.queryByRole('link', { name: 'Today' })).toBeNull()
  })

  it('shows the signed out page without a session', async () => {
    renderApp({ routes: appRoutes, path: '/signed-out' })

    expect(await screen.findByRole('heading', { name: 'You are signed out' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Sign in again' })).toBeTruthy()
  })

  it('shows Create household when the login has no household', async () => {
    renderApp({
      routes: appRoutes,
      path: '/',
      tokens: signedInTokens(),
      session: { ...HOUSEHOLD_SESSION, householdId: null },
    })

    expect(await screen.findByRole('heading', { name: 'Create household' })).toBeTruthy()
    expect(screen.queryByRole('link', { name: 'Today' })).toBeNull()
  })

  it('shows Could not load your account with Try again when the session cannot load', async () => {
    const tokens = signedInTokens()
    tokens.restoreOutcome = 'unavailable'
    renderApp({
      routes: appRoutes,
      path: '/',
      tokens,
      session: new Error('down'),
    })

    expect(await screen.findByRole('heading', { name: 'Could not load your account' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy()
  })

  it('opens the route first opened after sign-in', async () => {
    window.sessionStorage.setItem('family-hub.return-route', '/settings')
    renderApp({ routes: appRoutes, path: '/', tokens: signedInTokens() })

    expect(await screen.findByRole('heading', { name: 'Settings' })).toBeTruthy()
  })

  it('opens the root when the stored route is not a local route', async () => {
    window.sessionStorage.setItem('family-hub.return-route', '//evil.example')
    renderApp({ routes: appRoutes, path: '/settings', tokens: signedInTokens() })

    expect(await screen.findByRole('heading', { name: 'Smith home' })).toBeTruthy()
  })

  it('stays on the opened route when a signed in app reloads', async () => {
    window.sessionStorage.clear()
    renderApp({ routes: appRoutes, path: '/settings', tokens: signedInTokens() })

    expect(await screen.findByRole('heading', { name: 'Settings' })).toBeTruthy()
  })
})

describe('FH-23 state gallery route', () => {
  afterEach(cleanup)

  it('shows each state component when the dev route renders', async () => {
    const router = createMemoryRouter(appRoutes, { initialEntries: ['/__states'] })
    render(<RouterProvider router={router} />)

    expect(await screen.findByRole('status', {}, { timeout: 5000 })).toBeTruthy()
    expect(screen.getByRole('alert')).toBeTruthy()
    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(2)
  })

  it('has no gallery route when not in development', async () => {
    vi.stubEnv('DEV', false)
    vi.resetModules()

    const { appRoutes: productionRoutes } = await import('./routes')

    expect(productionRoutes.map((route) => route.path)).toEqual(['/signed-out', undefined])
    vi.unstubAllEnvs()
  })
})
