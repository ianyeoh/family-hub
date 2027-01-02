import type { ApiClient } from '@family-hub/api-client'
import { ApiError } from '@family-hub/api-client'
import type { HouseholdResponse } from '@family-hub/core'
import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { HOUSEHOLD_SESSION } from '../../testing/render-app'
import {
  CREATED,
  NO_HOUSEHOLD,
  deviceZone,
  field,
  fill,
  ready,
  submit,
} from './create-household-harness'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('FH-43 create household flow', () => {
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
    const create = vi.fn<ApiClient['createHousehold']>(
      () =>
        new Promise((resolve) => {
          finish = resolve
        }),
    )
    await ready('/', { createHousehold: create })
    fill('Test home', 'Ana')

    submit()
    submit()

    expect(create).toHaveBeenCalledTimes(1)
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

  it('sends nothing when the form is submitted offline', async () => {
    const create = await ready()
    fill('Test home', 'Ana')
    act(() => {
      vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
      window.dispatchEvent(new Event('offline'))
    })

    const form = field('Household name').form
    if (form === null) throw new Error('no form')
    fireEvent.submit(form)

    expect(create).not.toHaveBeenCalled()
  })

  it('shows You need an invite when the server answers FORBIDDEN', async () => {
    await ready('/', { createHousehold: () => Promise.reject(new ApiError(403, 'FORBIDDEN')) })
    fill('Test home', 'Ana')

    submit()

    expect(await screen.findByRole('heading', { name: 'You need an invite' })).toBeTruthy()
  })
})
