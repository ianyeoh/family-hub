import { cleanup, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

describe('F1 app entry', () => {
  afterEach(cleanup)

  it('mounts the app shell into the root element when the page has one', async () => {
    document.body.innerHTML = '<div id="root"></div>'

    await import('./main')

    const heading = await screen.findByRole('heading', { level: 1 })
    expect(heading.textContent).toBe('Family Hub')
  })
})
