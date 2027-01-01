import { describe, expect, it } from 'vitest'
import { numericClientId } from './client-id'

describe('numericClientId', () => {
  it('separates ids that differ only above U+FFFF', () => {
    expect(numericClientId('cli_\u{1F600}')).not.toBe(numericClientId('cli_\u{1F601}'))
  })

  it('separates ids that differ in one ordinary character', () => {
    expect(numericClientId('cli_a')).not.toBe(numericClientId('cli_b'))
  })

  it('returns the same number for the same id', () => {
    expect(numericClientId('cli_a')).toBe(numericClientId('cli_a'))
  })

  it('returns an unsigned 32-bit integer', () => {
    const value = numericClientId('cli_\u{1F600}')

    expect(Number.isInteger(value)).toBe(true)
    expect(value).toBeGreaterThanOrEqual(0)
    expect(value).toBeLessThanOrEqual(0xffffffff)
  })
})
