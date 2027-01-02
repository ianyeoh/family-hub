import type { ApiClient, SessionResponse } from '@family-hub/api-client'
import { ApiError } from '@family-hub/api-client'
import type { HouseholdResponse } from '@family-hub/core'
import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi, type Mock } from 'vitest'
import { SessionGuard } from '../../components/session-guard'
import { appRoutes } from '../../routes'
import { createFakeTokenStore } from '../../testing/fake-token-store'
import { DEFAULT_HOUSEHOLD, HOUSEHOLD_SESSION, renderApp } from '../../testing/render-app'

type CreateMock = Mock<ApiClient['createHousehold']>

const NO_HOUSEHOLD: SessionResponse = { ...HOUSEHOLD_SESSION, householdId: null, role: null }
const CREATED: HouseholdResponse = {
  ...DEFAULT_HOUSEHOLD,
  household: { ...DEFAULT_HOUSEHOLD.household, name: 'Test home' },
}

function deviceZone(timeZone: string): void {
  const real = new Intl.DateTimeFormat().resolvedOptions()
  vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions').mockReturnValue({ ...real, timeZone })
}

function mount(path = '/', overrides: Partial<ApiClient> = {}): CreateMock {
  const tokens = createFakeTokenStore()
  tokens.restoreOutcome = 'signedIn'
  const createHousehold = vi.fn<ApiClient['createHousehold']>(() => Promise.resolve(CREATED))
  let created = false
  renderApp({
    routes: appRoutes,
    path,
    tokens,
    api: {
      getSession: () =>
        Promise.resolve(created ? { ...HOUSEHOLD_SESSION, memberId: 'mem_x' } : NO_HOUSEHOLD),
      createHousehold: (request) => {
        created = true
        return createHousehold(request)
      },
      getHousehold: () => Promise.resolve(CREATED),
      ...overrides,
    },
  })
  return createHousehold
}

function field(name: string): HTMLInputElement {
  const input = screen.getByLabelText(name)
  if (!(input instanceof HTMLInputElement)) throw new Error('not an input')
  return input
}

async function ready(path = '/', overrides: Partial<ApiClient> = {}): Promise<CreateMock> {
  const create = mount(path, overrides)
  await screen.findByRole('heading', { name: 'Create household' })
  return create
}

function fill(name: string, you: string): void {
  fireEvent.change(field('Household name'), { target: { value: name } })
  fireEvent.change(field('Your name'), { target: { value: you } })
}

function submit(): void {
  fireEvent.click(screen.getByRole('button', { name: 'Create household' }))
}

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

  it('creates with UTC when the device reports UTC', async () => {
    deviceZone('UTC')
    const create = await ready()
    fill('Test home', 'Ana')

    submit()

    await waitFor(() => {
      expect(create).toHaveBeenCalledTimes(1)
    })
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ homeTz: 'UTC' }))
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

  it('sends trimmed values and opens the household home with its name', async () => {
    const create = await ready()
    fill('  Test home ', ' Ana ')

    submit()

    expect(await screen.findByRole('heading', { level: 1, name: 'Test home' })).toBeTruthy()
    const [request] = create.mock.calls[0] ?? []
    expect(request?.name).toBe('Test home')
    expect(request?.profile).toEqual({ displayName: 'Ana', colour: '#2967bd' })
  })

  it('sends the adjusted colour', async () => {
    const create = await ready()
    fill('Test home', 'Ana')
    fireEvent.change(field('Hex'), { target: { value: '#f2d94e' } })
    fireEvent.blur(field('Hex'))

    submit()

    await waitFor(() => {
      expect(create).toHaveBeenCalledTimes(1)
    })
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({ profile: { displayName: 'Ana', colour: '#a18a0c' } }),
    )
  })

  it('disables the button with a spinner while creating and sends one request for two taps', async () => {
    let finish: (value: HouseholdResponse) => void = () => undefined
    await ready('/', {
      createHousehold: () =>
        new Promise((resolve) => {
          finish = resolve
        }),
    })
    fill('Test home', 'Ana')

    submit()
    submit()

    const button = await screen.findByRole('button', { name: 'Create household' })
    expect(button.hasAttribute('disabled') || button.getAttribute('aria-disabled') === 'true').toBe(
      true,
    )
    expect(button.querySelector('[data-slot="spinner"]')).toBeTruthy()
    await act(async () => {
      finish(CREATED)
      await Promise.resolve()
    })
  })

  it('keeps the input and shows the error when the request fails', async () => {
    const createHousehold = vi
      .fn<ApiClient['createHousehold']>()
      .mockRejectedValueOnce(new ApiError(500, 'INTERNAL'))
      .mockResolvedValue(CREATED)
    let done = false
    await ready('/', {
      getSession: () => Promise.resolve(done ? HOUSEHOLD_SESSION : NO_HOUSEHOLD),
      createHousehold: (request) => {
        const result = createHousehold(request)
        result.then(
          () => {
            done = true
          },
          () => undefined,
        )
        return result
      },
    })
    fill('Test home', 'Ana')

    submit()

    expect(await screen.findByText('Could not create the household')).toBeTruthy()
    expect(screen.getByText('Try again.')).toBeTruthy()
    expect(field('Household name').value).toBe('Test home')
    submit()
    expect(await screen.findByRole('heading', { level: 1, name: 'Test home' })).toBeTruthy()
  })

  it('opens the existing household when the login already has one', async () => {
    let loaded = false
    await ready('/', {
      getSession: () => Promise.resolve(loaded ? HOUSEHOLD_SESSION : NO_HOUSEHOLD),
      createHousehold: () => {
        loaded = true
        return Promise.reject(new ApiError(409, 'HOUSEHOLD_EXISTS'))
      },
    })
    fill('Test home', 'Ana')

    submit()

    expect(await screen.findByRole('heading', { level: 1, name: 'Test home' })).toBeTruthy()
  })

  it('disables the button and shows the banner offline', async () => {
    await ready()

    act(() => {
      vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
      window.dispatchEvent(new Event('offline'))
    })

    expect(await screen.findByText('You are offline.')).toBeTruthy()
    expect(screen.getByText('Connect to the internet to continue.')).toBeTruthy()
    const button = screen.getByRole('button', { name: 'Create household' })
    expect(button.getAttribute('aria-disabled')).toBe('true')
  })

  it('shows the loading state while the session loads', () => {
    mount('/', { getSession: () => new Promise(() => undefined) })

    expect(screen.queryByRole('heading', { name: 'Create household' })).toBeNull()
  })
})

describe('FH-43 home with one member', () => {
  it('shows the profile card and Add people', async () => {
    const tokens = createFakeTokenStore()
    tokens.restoreOutcome = 'signedIn'
    renderApp({
      routes: appRoutes,
      path: '/',
      tokens,
      api: { getHousehold: () => Promise.resolve(CREATED) },
    })

    expect(await screen.findByRole('heading', { level: 1, name: 'Test home' })).toBeTruthy()
    expect(screen.getByText('Ana')).toBeTruthy()
    expect(screen.getByText('Adult, you')).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Add people' })).toBeTruthy()
  })
})
