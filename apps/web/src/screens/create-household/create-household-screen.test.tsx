import { cleanup, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { SessionGuard } from '../../components/session-guard'
import { createFakeTokenStore } from '../../testing/fake-token-store'
import { renderApp } from '../../testing/render-app'
import {
  NO_HOUSEHOLD,
  deviceZone,
  field,
  fill,
  mount,
  ready,
  submit,
} from './create-household-harness'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('FH-43 create household screen', () => {
  it('shows U2 for a signed-in login with no household on every route except the invite steps', async () => {
    await ready('/')
    cleanup()
    await ready('/settings')
  })

  it.each(['/join/abc', '/join/abc/sign-in', '/join/abc/create', '/join/abc/profile'])(
    'shows no U2 on %s',
    async (path) => {
      const tokens = createFakeTokenStore()
      tokens.restoreOutcome = 'signedIn'
      renderApp({
        routes: [
          {
            Component: SessionGuard,
            children: [{ path: '/join/*', element: <div data-testid="join-stub" /> }],
          },
        ],
        path,
        tokens,
        session: NO_HOUSEHOLD,
      })
      await screen.findByTestId('join-stub')
      expect(screen.queryByRole('heading', { name: 'Create household' })).toBeNull()
    },
  )

  it('shows the heading, fields and one primary button with empty names', async () => {
    await ready()

    expect(field('Household name').value).toBe('')
    expect(field('Household name').placeholder).toBe('Smith home')
    expect(field('Your name').value).toBe('')
    expect(screen.getByLabelText('Time zone')).toBeTruthy()
    expect(screen.getAllByRole('button', { name: 'Create household' })).toHaveLength(1)
  })

  it('starts the colour at #2967bd', async () => {
    await ready()

    expect(field('Hex').value).toBe('#2967bd')
  })

  it('shows the device time zone', async () => {
    deviceZone('Australia/Sydney')
    await ready()

    expect(screen.getByLabelText<HTMLSelectElement>('Time zone').value).toBe('Australia/Sydney')
  })

  it.each([
    ['empty household name', '   ', 'Ana', 'Enter 1 to 40 characters.'],
    ['household name over 40', 'x'.repeat(41), 'Ana', 'Enter 1 to 40 characters.'],
    ['empty your name', 'Test home', '', 'Enter 1 to 30 characters.'],
    ['your name over 30', 'Test home', 'x'.repeat(31), 'Enter 1 to 30 characters.'],
  ])('shows an error and sends nothing for %s', async (_label, name, you, message) => {
    const create = await ready()
    fill(name, you)

    submit()

    expect(await screen.findByText(message)).toBeTruthy()
    expect(create).not.toHaveBeenCalled()
  })

  it('shows the loading state while the session loads', () => {
    mount('/', { getSession: () => new Promise(() => undefined) })

    expect(screen.queryByRole('heading', { name: 'Create household' })).toBeNull()
  })
})
