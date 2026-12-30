import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Input } from './input'

describe('FH-15 input', () => {
  it('renders a text box with the touch target classes', () => {
    render(<Input aria-labelledby="name" />)

    const input = screen.getByRole('textbox')

    expect(input.className).toContain('min-h-target')
    expect(input.className).toContain('min-w-target')
  })
})
