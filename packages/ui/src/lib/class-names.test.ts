import { describe, expect, it } from 'vitest'
import { cn } from './class-names'

describe('FH-15 class names', () => {
  it('keeps the last of two conflicting utilities', () => {
    expect(cn('p-2', 'p-4')).toBe('p-4')
  })

  it('drops falsy values', () => {
    expect(cn('p-2', false, undefined, 'm-1')).toBe('p-2 m-1')
  })
})
