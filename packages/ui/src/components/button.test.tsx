import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { Button } from './button'

afterEach(cleanup)

describe('FH-15 button', () => {
  it('renders a button with the accessible name passed in and the touch target classes', () => {
    render(<Button>Save</Button>)

    const button = screen.getByRole('button', { name: 'Save' })

    expect(button.className).toContain('min-h-target')
    expect(button.className).toContain('min-w-target')
  })
})

describe('FH-15 button disabled', () => {
  it.each(['default', 'destructive', 'secondary', 'outline', 'ghost'] as const)(
    'swaps the %s variant to the sunk surface and disabled text when disabled',
    (variant) => {
      render(
        <Button variant={variant} disabled>
          Save
        </Button>,
      )

      const classes = screen.getByRole('button', { name: 'Save' }).className

      expect(classes).toContain('disabled:bg-surface-sunk')
      expect(classes).toContain('disabled:text-ink-disabled')
      expect(classes).toContain('disabled:cursor-not-allowed')
      expect(classes).not.toContain('disabled:pointer-events-none')
    },
  )
})

describe('FH-15 button asChild', () => {
  it('renders the child element with the button classes instead of a button', () => {
    render(
      <Button asChild variant="ghost">
        <a href="/home">Home</a>
      </Button>,
    )

    const link = screen.getByRole('link', { name: 'Home' })

    expect(screen.queryByRole('button')).toBeNull()
    expect(link.getAttribute('data-slot')).toBe('button')
    expect(link.className).toContain('min-h-target')
  })

  it('merges a custom class name', () => {
    render(<Button className="extra">Save</Button>)

    expect(screen.getByRole('button', { name: 'Save' }).className).toContain('extra')
  })
})
