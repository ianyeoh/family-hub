import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { StaleState } from './stale-state'

describe('FH-23 stale state', () => {
  afterEach(cleanup)

  it.each(['notice', 'warning'] as const)('shows the label at the %s level', (level) => {
    render(<StaleState label="Last updated 2 minutes ago" level={level} />)

    expect(screen.getByText('Last updated 2 minutes ago')).toBeTruthy()
  })

  it('uses the info icon for a notice', () => {
    const { container } = render(<StaleState label="Last updated" level="notice" />)

    expect(container.querySelector('[data-icon]')?.getAttribute('data-icon')).toBe('info')
  })

  it('uses the warning icon for a warning', () => {
    const { container } = render(<StaleState label="Last updated" level="warning" />)

    expect(container.querySelector('[data-icon]')?.getAttribute('data-icon')).toBe('warning')
  })

  it('shows the detail line under the label when given', () => {
    render(<StaleState label="Last updated" detail="Catching up." level="notice" />)

    expect(screen.getByText('Catching up.')).toBeTruthy()
  })

  it('shows no detail line when none is given', () => {
    const { container } = render(<StaleState label="Last updated" level="notice" />)

    expect(container.querySelectorAll('p')).toHaveLength(0)
  })

  it('draws an info-coloured edge and tint for a notice', () => {
    const { container } = render(<StaleState label="Last updated" level="notice" />)
    const root = container.firstElementChild

    expect(root?.className).toContain('bg-info-soft')
    expect(root?.className).toContain('border-info')
  })

  it('draws a warning-coloured edge and tint for a warning', () => {
    const { container } = render(<StaleState label="Last updated" level="warning" />)
    const root = container.firstElementChild

    expect(root?.className).toContain('bg-warn-soft')
    expect(root?.className).toContain('border-warn')
  })
})
