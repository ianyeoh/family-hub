import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { Input } from './input'

afterEach(cleanup)

describe('FH-15 input', () => {
  it('renders a text box with the touch target classes', () => {
    render(<Input aria-labelledby="name" />)

    const input = screen.getByRole('textbox')

    expect(input.className).toContain('min-h-target')
    expect(input.className).toContain('min-w-target')
  })
})

describe('FH-15 input states', () => {
  it('uses the sunk surface and disabled text when disabled', () => {
    render(<Input aria-labelledby="name" disabled />)

    const classes = screen.getByRole('textbox').className

    expect(classes).toContain('disabled:bg-surface-sunk')
    expect(classes).toContain('disabled:text-ink-disabled')
    expect(classes).toContain('disabled:border-line')
  })

  it('adds an inset left bar to the danger border when invalid', () => {
    render(<Input aria-labelledby="name" aria-invalid="true" />)

    const classes = screen.getByRole('textbox').className

    expect(classes).toContain('aria-invalid:border-danger')
    expect(classes).toContain('aria-invalid:shadow-[inset_var(--space-1)_0_0_var(--danger)]')
  })

  it('changes the border on hover and focus', () => {
    render(<Input aria-labelledby="name" />)

    const classes = screen.getByRole('textbox').className

    expect(classes).toContain('hover:border-ink-2')
    expect(classes).toContain('focus-visible:border-accent')
  })
})
