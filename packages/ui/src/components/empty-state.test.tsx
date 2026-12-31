import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { EmptyState } from './empty-state'

describe('FH-23 empty state', () => {
  afterEach(cleanup)

  it('shows the title, the hint and a button named by the action label', () => {
    render(<EmptyState title="No events today" hint="Nothing planned" actionLabel="Add event" />)

    expect(screen.getByRole('heading', { level: 2, name: 'No events today' })).toBeTruthy()
    expect(screen.getByText('Nothing planned')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Add event' })).toBeTruthy()
  })

  it('calls the action once when the button is clicked', () => {
    const onAction = vi.fn()
    render(<EmptyState title="No events today" actionLabel="Add event" onAction={onAction} />)

    fireEvent.click(screen.getByRole('button', { name: 'Add event' }))

    expect(onAction).toHaveBeenCalledTimes(1)
  })

  it('renders no button when there are no action props', () => {
    render(<EmptyState title="No events today" />)

    expect(screen.queryByRole('button')).toBeNull()
  })

  it('shows the calendar icon above the title', () => {
    const { container } = render(<EmptyState title="No events today" />)

    expect(container.querySelector('[data-icon="calendar"]')).toBeTruthy()
  })

  it('shows the plus icon inside the action button', () => {
    render(<EmptyState title="No events today" actionLabel="Add event" />)

    const button = screen.getByRole('button', { name: 'Add event' })

    expect(button.querySelector('[data-icon="plus"]')).toBeTruthy()
  })
})
