import type { ApiClient, SessionResponse } from '@family-hub/api-client'
import type { HouseholdResponse } from '@family-hub/core'
import { fireEvent, screen } from '@testing-library/react'
import { vi, type Mock } from 'vitest'
import { appRoutes } from '../../routes'
import { createFakeTokenStore } from '../../testing/fake-token-store'
import { DEFAULT_HOUSEHOLD, HOUSEHOLD_SESSION, renderApp } from '../../testing/render-app'

export type CreateMock = Mock<ApiClient['createHousehold']>

export const NO_HOUSEHOLD: SessionResponse = { ...HOUSEHOLD_SESSION, householdId: null, role: null }
export const CREATED: HouseholdResponse = {
  ...DEFAULT_HOUSEHOLD,
  household: { ...DEFAULT_HOUSEHOLD.household, name: 'Test home' },
}

export function deviceZone(timeZone: string): void {
  const real = new Intl.DateTimeFormat().resolvedOptions()
  vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions').mockReturnValue({ ...real, timeZone })
}

export function mount(path = '/', overrides: Partial<ApiClient> = {}): CreateMock {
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

export function field(name: string): HTMLInputElement {
  const input = screen.getByLabelText(name)
  if (!(input instanceof HTMLInputElement)) throw new Error('not an input')
  return input
}

export async function ready(path = '/', overrides: Partial<ApiClient> = {}): Promise<CreateMock> {
  const create = mount(path, overrides)
  await screen.findByRole('heading', { name: 'Create household' })
  return create
}

export function fill(name: string, you: string): void {
  fireEvent.change(field('Household name'), { target: { value: name } })
  fireEvent.change(field('Your name'), { target: { value: you } })
}

export function submit(): void {
  fireEvent.click(screen.getByRole('button', { name: 'Create household' }))
}
