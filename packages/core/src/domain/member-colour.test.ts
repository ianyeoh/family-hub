import { describe, expect, it } from 'vitest'
import {
  adjustMemberColour,
  colourDistance,
  contrastRatio,
  MEMBER_SURFACES,
  memberTextColour,
  passesMemberContrast,
  suggestMemberColour,
} from './member-colour'

function randomColour(seed: number): string {
  let state = seed
  const next = (): number => {
    state = (state * 1664525 + 1013904223) % 4294967296
    return state % 256
  }
  return `#${[next(), next(), next()].map((v) => v.toString(16).padStart(2, '0')).join('')}`
}

describe('member colour', () => {
  it('adjusts #f2d94e to #a18a0c', () => {
    expect(adjustMemberColour('#f2d94e')).toBe('#a18a0c')
  })

  it('keeps #3a6fae unchanged', () => {
    expect(adjustMemberColour('#3a6fae')).toBe('#3a6fae')
  })

  it('picks black or white initial text by contrast', () => {
    expect(memberTextColour('#a18a0c')).toBe('#000000')
    expect(memberTextColour('#2967bd')).toBe('#ffffff')
  })

  it('gives 3:1 on --surface and --bg in both themes for 1,000 random colours', () => {
    for (let index = 0; index < 1000; index += 1) {
      const adjusted = adjustMemberColour(randomColour(index + 1))
      for (const surface of MEMBER_SURFACES) {
        expect(contrastRatio(adjusted, surface)).toBeGreaterThanOrEqual(3)
      }
      expect(passesMemberContrast(adjusted)).toBe(true)
    }
  })

  it('fails a colour under 3:1', () => {
    expect(passesMemberContrast('#f2d94e')).toBe(false)
    expect(passesMemberContrast('#ffffff')).toBe(false)
  })

  it('suggests #2967bd for an empty household', () => {
    expect(suggestMemberColour([])).toBe('#2967bd')
  })

  it('suggests the hue farthest from existing colours', () => {
    const suggested = suggestMemberColour(['#2967bd'])
    expect(colourDistance(suggested, '#2967bd')).toBeGreaterThan(40)
    expect(passesMemberContrast(suggested)).toBe(true)
  })

  it('measures distance zero for equal colours', () => {
    expect(colourDistance('#2967bd', '#2967bd')).toBe(0)
  })
})
