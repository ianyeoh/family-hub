import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { LoadingState } from './loading-state'

describe('FH-23 loading state', () => {
  afterEach(cleanup)

  it('puts the label inside a status element', () => {
    render(<LoadingState label="Loading today" />)

    expect(screen.getByRole('status').textContent).toBe('Loading today')
  })

  it('hides the spinner from assistive technology', () => {
    render(<LoadingState label="Loading today" />)

    const spinner = screen.getByRole('status').querySelector('[data-slot="spinner"]')
    expect(spinner?.getAttribute('aria-hidden')).toBe('true')
  })
})
