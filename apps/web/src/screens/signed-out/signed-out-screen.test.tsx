import { cleanup, fireEvent, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { appRoutes } from '../../routes'
import { renderApp } from '../../testing/render-app'

describe('FH-41 signed out screen', () => {
  afterEach(cleanup)

  it('shows the sign-in screen when Sign in again is pressed', async () => {
    renderApp({ routes: appRoutes, path: '/signed-out' })

    fireEvent.click(await screen.findByRole('button', { name: 'Sign in again' }))

    expect(await screen.findByRole('heading', { name: 'Sign in to Family Hub' })).toBeTruthy()
  })
})
