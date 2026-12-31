import { cleanup, render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { appRoutes } from './routes'

async function renderAt(path: string): Promise<void> {
  const router = createMemoryRouter(appRoutes, { initialEntries: [path] })
  render(<RouterProvider router={router} />)
  await screen.findByRole('heading', { level: 1 })
}

describe('F1 app shell', () => {
  afterEach(cleanup)

  it('shows one h1 with the app name when the root route renders', async () => {
    await renderAt('/')

    const headings = screen.getAllByRole('heading', { level: 1 })
    expect(headings).toHaveLength(1)
    expect(headings[0]?.textContent).toBe('Family Hub')
  })

  it('shows one Today link to the root when the root route renders', async () => {
    await renderAt('/')

    const links = screen.getAllByRole('link')
    expect(links).toHaveLength(1)
    expect(screen.getByRole('link', { name: 'Today' }).getAttribute('href')).toBe('/')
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

    expect(productionRoutes[0]?.children?.map((route) => route.path)).toEqual(['/'])
    vi.unstubAllEnvs()
  })
})
