import { describe, expect, it } from 'vitest'
import { colourDistance } from './colour-distance'

describe('FH-262 colour distance', () => {
  it('is zero for the same colour', () => {
    expect(colourDistance('#2d5d9a', '#2d5d9a', 'normal')).toBe(0)
  })

  it('is about 100 between black and white', () => {
    expect(colourDistance('#000000', '#ffffff', 'normal')).toBeCloseTo(100, 0)
  })

  it('is symmetric', () => {
    expect(colourDistance('#b4560a', '#227b62', 'normal')).toBeCloseTo(
      colourDistance('#227b62', '#b4560a', 'normal'),
      6,
    )
  })

  it.each(['protan', 'deutan'] as const)('pulls red and green closer for %s vision', (vision) => {
    expect(colourDistance('#c03020', '#30a030', vision)).toBeLessThan(
      colourDistance('#c03020', '#30a030', 'normal'),
    )
  })

  it('pulls blue and green closer for tritan vision', () => {
    expect(colourDistance('#2040c0', '#20a090', 'tritan')).toBeLessThan(
      colourDistance('#2040c0', '#20a090', 'normal'),
    )
  })
})
