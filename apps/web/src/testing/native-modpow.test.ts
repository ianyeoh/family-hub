import { describe, expect, it } from 'vitest'
import { powMod } from './native-modpow'

describe('native modPow', () => {
  it('matches a known small result', () => {
    expect(powMod(4n, 13n, 497n)).toBe(445n)
  })

  it('reduces a negative base into the modulus', () => {
    expect(powMod(-2n, 3n, 7n)).toBe(6n)
  })

  it('returns one for a zero exponent', () => {
    expect(powMod(12345n, 0n, 97n)).toBe(1n)
  })

  it('satisfies Fermat for a large prime', () => {
    const prime = 2n ** 521n - 1n
    expect(powMod(3n, prime - 1n, prime)).toBe(1n)
  })
})
