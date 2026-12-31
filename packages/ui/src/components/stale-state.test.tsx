import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { StaleState } from './stale-state'

describe('FH-23 stale state', () => {
  afterEach(cleanup)

  it.each(['notice', 'warning'] as const)('shows the label at the %s level', (level) => {
    render(<StaleState label="Last updated 9:38 am" level={level} />)

    expect(screen.getByText('Last updated 9:38 am')).toBeTruthy()
  })

  it('uses the info icon for a notice', () => {
    const { container } = render(<StaleState label="Last updated" level="notice" />)

    expect(container.querySelector('[data-icon]')?.getAttribute('data-icon')).toBe('info')
  })

  it('uses the warning icon for a warning', () => {
    const { container } = render(<StaleState label="Last updated" level="warning" />)

    expect(container.querySelector('[data-icon]')?.getAttribute('data-icon')).toBe('warning')
  })
})
