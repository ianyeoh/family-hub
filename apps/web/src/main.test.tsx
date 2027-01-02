import { cleanup, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('./auth/token-store', async () => {
  const { createFakeTokenStore } = await import('./testing/fake-token-store')
  return { createTokenStore: createFakeTokenStore }
})

function stubConfig(response: Response): void {
  vi.stubGlobal('fetch', () => Promise.resolve(response))
}

const CONFIG = {
  apiBaseUrl: '',
  cognitoUserPoolId: 'us-east-1_test',
  cognitoClientId: 'client',
  signInProviders: [],
  realtimeHttpHost: 'http.example.com',
  realtimeRealtimeHost: 'rt.example.com',
}

describe('F1 app entry', () => {
  beforeEach(() => {
    vi.resetModules()
    window.localStorage.clear()
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('mounts the sign-in screen into the root element when there is no session', async () => {
    document.body.innerHTML = '<div id="root"></div>'
    stubConfig(new Response(JSON.stringify(CONFIG), { status: 200 }))

    await import('./main')

    const heading = await screen.findByRole('heading', { level: 1 })
    expect(heading.textContent).toBe('Sign in to Family Hub')
  })

  it('shows Could not load your account when the config cannot load', async () => {
    document.body.innerHTML = '<div id="root"></div>'
    stubConfig(new Response('{}', { status: 404 }))

    await import('./main')

    expect(await screen.findByRole('heading', { name: 'Could not load your account' })).toBeTruthy()
  })
})
