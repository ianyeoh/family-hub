import { describe, expect, it } from 'vitest'
import { formatItemCount } from './format-item-count'

describe('C15 item count', () => {
  it.each([
    [6, '6 items'],
    [2, '2 items'],
    [1, '1 item'],
    [0, ''],
  ])('reads %s as "%s"', (count, expected) => {
    expect(formatItemCount(count)).toBe(expected)
  })

  it('reads a thousand with a separator', () => {
    expect(formatItemCount(1200)).toBe('1,200 items')
  })

  it.each([-1, 1.5, Number.NaN])('gives no text for the invalid count %s', (count) => {
    expect(formatItemCount(count)).toBe('')
  })
})
