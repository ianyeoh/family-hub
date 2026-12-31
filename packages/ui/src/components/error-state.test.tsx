import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ErrorState, type ErrorStateProps } from './error-state'

const baseProps: ErrorStateProps = {
  title: 'Could not load today',
  hint: 'Check your connection.',
  retryLabel: 'Try again',
  detailsLabel: 'Details',
  onRetry: vi.fn(),
}

describe('FH-23 error state', () => {
  afterEach(cleanup)

  it('announces itself as an alert with title and hint', () => {
    render(<ErrorState {...baseProps} />)

    const alert = screen.getByRole('alert')
    expect(alert.textContent).toContain('Check your connection.')
    expect(screen.getByRole('heading', { level: 2, name: 'Could not load today' })).toBeTruthy()
  })

  it('calls retry once when the retry button is clicked', () => {
    const onRetry = vi.fn()
    render(<ErrorState {...baseProps} onRetry={onRetry} />)

    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))

    expect(onRetry).toHaveBeenCalledTimes(1)
  })

  it('renders no disclosure when there are no details', () => {
    const { container } = render(<ErrorState {...baseProps} />)

    expect(container.querySelector('details')).toBeNull()
  })

  it('puts the details text inside a disclosure titled by the details label', () => {
    const { container } = render(<ErrorState {...baseProps} details="HTTP 503" />)

    const disclosure = container.querySelector('details')
    expect(disclosure?.querySelector('summary')?.textContent).toBe('Details')
    expect(disclosure?.textContent).toContain('HTTP 503')
  })
})
