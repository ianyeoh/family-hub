import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { FormFooter } from './form-footer'

afterEach(cleanup)

const classesOf = (testId: string): string[] =>
  (screen.getByTestId(testId).getAttribute('class') ?? '').split(/\s+/)

describe('form footer', () => {
  it('puts the primary action bottom right on tablet and desktop', () => {
    render(
      <FormFooter data-testid="footer">
        <button type="button">Cancel</button>
        <button type="submit">Save</button>
      </FormFooter>,
    )

    const classes = classesOf('footer')
    expect(classes).toContain('sm:flex-row')
    expect(classes).toContain('sm:justify-end')
    expect(screen.getAllByRole('button').at(-1)?.textContent).toBe('Save')
  })

  it('stacks full-width actions with the primary on top on phone', () => {
    render(
      <FormFooter data-testid="footer">
        <button type="button">Cancel</button>
        <button type="submit">Save</button>
      </FormFooter>,
    )

    const classes = classesOf('footer')
    expect(classes).toContain('flex-col-reverse')
    expect(classes).toContain('*:w-full')
    expect(classes).toContain('sm:*:w-auto')
  })

  it('keeps a sign-in button full width at every size', () => {
    render(
      <FormFooter layout="sign-in" data-testid="footer">
        <button type="submit">Sign in</button>
      </FormFooter>,
    )

    const classes = classesOf('footer')
    expect(classes).toContain('*:w-full')
    expect(classes).not.toContain('sm:*:w-auto')
    expect(classes).not.toContain('sm:justify-end')
  })
})
