import { describe, expect, it } from 'vitest'
import { contrastRatio } from './contrast-ratio'

describe('FH-15 design tokens', () => {
  it('gives 21 for black on white', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBe(21)
  })

  it('gives between 4.4 and 4.5 for mid grey on white', () => {
    const ratio = contrastRatio('#777777', '#ffffff')

    expect(ratio).toBeGreaterThan(4.4)
    expect(ratio).toBeLessThan(4.5)
  })

  it('gives the same ratio when foreground and background swap', () => {
    expect(contrastRatio('#1f5c4f', '#fffcf7')).toBe(contrastRatio('#fffcf7', '#1f5c4f'))
  })

  it('accepts three digit hex values', () => {
    expect(contrastRatio('#000', '#fff')).toBe(21)
  })
})
