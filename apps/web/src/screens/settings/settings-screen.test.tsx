import { ApiError, type ApiClient } from '@family-hub/api-client'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, describe, expect, it } from 'vitest'
import { AuthFailure } from '../../auth/auth-failure'
import { SessionProvider } from '../../auth/session-provider'
import { createFakeTokenStore, type FakeTokenStore } from '../../testing/fake-token-store'
import { SignedOutScreen } from '../signed-out/signed-out-screen'
import { SettingsScreen } from './settings-screen'

const SESSION = { userId: 'u1', householdId: null, memberId: null, role: null, permissions: [] }

function mount(
  tokens: FakeTokenStore,
  cleared: string[] = [],
  clear: () => Promise<void> = () => {
    cleared.push('data')
    return Promise.resolve()
  },
): void {
  const api: ApiClient = { getSession: () => Promise.resolve(SESSION) }
  const router = createMemoryRouter(
    [
      { path: '/settings', Component: SettingsScreen },
      { path: '/signed-out', Component: SignedOutScreen },
    ],
    { initialEntries: ['/settings'] },
  )
  render(
    <SessionProvider tokens={tokens} api={api} clearLocalData={clear}>
      <RouterProvider router={router} />
    </SessionProvider>,
  )
}

function signedInTokens(): FakeTokenStore {
  const tokens = createFakeTokenStore()
  tokens.restoreOutcome = 'signedIn'
  return tokens
}

function type(label: string, value: string): void {
  fireEvent.change(screen.getByLabelText(label), { target: { value } })
}

function fillChange(current: string, next: string, repeated: string): void {
  type('Current password', current)
  type('New password', next)
  type('Confirm new password', repeated)
  fireEvent.click(screen.getByRole('button', { name: 'Change password' }))
}

describe('FH-41 settings', () => {
  afterEach(cleanup)

  it('shows Password changed after a correct change', async () => {
    const tokens = signedInTokens()
    mount(tokens)
    await screen.findByRole('button', { name: 'Sign out' })

    fillChange('old password!', 'a much longer password', 'a much longer password')

    expect(await screen.findByText('Password changed.')).toBeTruthy()
    expect(tokens.calls).toContain('changePassword:old password!')
  })

  it('shows Current password is not right when the current password is wrong', async () => {
    const tokens = signedInTokens()
    tokens.changePassword = (): Promise<void> => Promise.reject(new AuthFailure('wrong'))
    mount(tokens)
    await screen.findByRole('button', { name: 'Sign out' })

    fillChange('bad', 'a much longer password', 'a much longer password')

    expect(await screen.findByText('Current password is not right.')).toBeTruthy()
  })

  it('shows Use 12 or more characters for a short new password and sends no request', async () => {
    const tokens = signedInTokens()
    mount(tokens)
    await screen.findByRole('button', { name: 'Sign out' })

    fillChange('old password!', 'short', 'short')

    expect(screen.getByText('Use 12 or more characters.')).toBeTruthy()
    expect(tokens.calls.filter((call) => call.startsWith('changePassword'))).toHaveLength(0)
  })

  it('shows Passwords do not match when the entries differ', async () => {
    mount(signedInTokens())
    await screen.findByRole('button', { name: 'Sign out' })

    fillChange('old password!', 'a much longer password', 'another long password')

    expect(screen.getByText('Passwords do not match.')).toBeTruthy()
  })

  it('shows Could not change the password for any other failure', async () => {
    const tokens = signedInTokens()
    tokens.changePassword = (): Promise<void> => Promise.reject(new ApiError(null, 'NETWORK'))
    mount(tokens)
    await screen.findByRole('button', { name: 'Sign out' })

    fillChange('old password!', 'a much longer password', 'a much longer password')

    expect(await screen.findByText('Could not change the password. Try again.')).toBeTruthy()
  })

  it('signs out, clears local data and lands on the signed out page', async () => {
    const tokens = signedInTokens()
    const cleared: string[] = []
    mount(tokens, cleared)
    await screen.findByRole('button', { name: 'Sign out' })

    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }))

    expect(await screen.findByRole('heading', { name: 'You are signed out' })).toBeTruthy()
    await waitFor(() => {
      expect(cleared).toEqual(['data'])
    })
    expect(tokens.calls).toContain('signOut')
  })

  it('still lands on the signed out page when clearing local data fails', async () => {
    const tokens = signedInTokens()
    mount(tokens, [], () => Promise.reject(new Error('blocked')))
    await screen.findByRole('button', { name: 'Sign out' })

    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }))

    expect(await screen.findByRole('heading', { name: 'You are signed out' })).toBeTruthy()
  })
})
