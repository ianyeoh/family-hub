import { expect, it } from 'vitest'
import { MEMBER_COLOURS, isColour } from './colour'

it('accepts only the eight palette values', () => {
  expect(MEMBER_COLOURS).toHaveLength(8)
  expect(isColour('#b4560a')).toBe(true)
  expect(isColour('#7b3fb0')).toBe(true)
  expect(isColour('#a83412')).toBe(false)
  expect(isColour('#9b3875')).toBe(false)
  expect(isColour('#B4560A')).toBe(false)
  expect(isColour('#000000')).toBe(false)
  expect(isColour(null)).toBe(false)
})
