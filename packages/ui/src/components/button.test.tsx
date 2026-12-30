import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Button } from './button'

describe('FH-15 button', () => {
  it('renders a button with the accessible name passed in and the touch target classes', () => {
    render(<Button>Save</Button>)

    const button = screen.getByRole('button', { name: 'Save' })

    expect(button.className).toContain('min-h-target')
    expect(button.className).toContain('min-w-target')
  })
})
