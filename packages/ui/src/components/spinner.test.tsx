import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Spinner } from './spinner'

describe('FH-15 spinner', () => {
  it('hides itself from assistive technology', () => {
    const { container } = render(<Spinner />)

    expect(container.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true')
  })
})
