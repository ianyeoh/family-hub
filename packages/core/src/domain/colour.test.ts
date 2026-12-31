import { expect, it } from 'vitest'
import { MEMBER_COLOURS, isColour } from './colour'

it('accepts only the eight palette values', () => {
  expect(MEMBER_COLOURS).toHaveLength(8)
  expect(isColour('#a83412')).toBe(true)
  expect(isColour('#A83412')).toBe(false)
  expect(isColour('#000000')).toBe(false)
  expect(isColour(null)).toBe(false)
})
