import { ApiError } from '@family-hub/api-client'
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
      api: { createHousehold: () => Promise.reject(new ApiError(403, 'FORBIDDEN')) },
    })
    fireEvent.change(await screen.findByLabelText('Household name'), { target: { value: 'Home' } })
    fireEvent.change(screen.getByLabelText('Your name'), { target: { value: 'Ana' } })
    fireEvent.click(screen.getByRole('button', { name: 'Create household' }))
    expect(await screen.findByRole('heading', { name: 'You need an invite' })).toBeTruthy()

    fireEvent.click(await screen.findByRole('button', { name: 'Sign out' }))

    expect(await screen.findByRole('heading', { name: 'You are signed out' })).toBeTruthy()
    expect(tokens.calls).toContain('signOut')
  })
})
