import { cleanup, fireEvent, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { appRoutes } from '../../routes'
import { createFakeTokenStore } from '../../testing/fake-token-store'
import { HOUSEHOLD_SESSION, renderApp } from '../../testing/render-app'

describe('FH-41 no household screen', () => {
  afterEach(cleanup)

  it('signs out and lands on the signed out page when Sign out is pressed', async () => {
    const tokens = createFakeTokenStore()
    tokens.restoreOutcome = 'signedIn'
    renderApp({
      routes: appRoutes,
      path: '/',
      tokens,
      session: { ...HOUSEHOLD_SESSION, householdId: null },
    })

    fireEvent.click(await screen.findByRole('button', { name: 'Sign out' }))

    expect(await screen.findByRole('heading', { name: 'You are signed out' })).toBeTruthy()
    expect(tokens.calls).toContain('signOut')
  })

  it('still lands on the signed out page when signing out fails', async () => {
    const tokens = createFakeTokenStore()
    tokens.restoreOutcome = 'signedIn'
    tokens.signOut = (): Promise<void> => Promise.reject(new Error('offline'))
    renderApp({
      routes: appRoutes,
      path: '/',
      tokens,
      session: { ...HOUSEHOLD_SESSION, householdId: null },
    })

    fireEvent.click(await screen.findByRole('button', { name: 'Sign out' }))

    expect(await screen.findByRole('heading', { name: 'You are signed out' })).toBeTruthy()
  })
})
