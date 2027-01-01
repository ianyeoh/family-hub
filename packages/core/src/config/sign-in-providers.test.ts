import { describe, expect, it } from 'vitest'
import { parseSignInProviders, SIGN_IN_PROVIDERS } from './sign-in-providers'

describe('FH-41 sign-in providers', () => {
  it('lists the closed set of providers in a fixed order', () => {
    expect(SIGN_IN_PROVIDERS).toEqual(['google', 'apple', 'microsoft'])
  })

  it('returns no providers for an empty list', () => {
    expect(parseSignInProviders([])).toEqual([])
  })

  it('keeps the list order', () => {
    expect(parseSignInProviders(['microsoft', 'google'])).toEqual(['microsoft', 'google'])
  })

  it('rejects a value outside the union', () => {
    expect(() => parseSignInProviders(['google', 'github'])).toThrow('Invalid signInProviders')
  })

  it('rejects a duplicate provider', () => {
    expect(() => parseSignInProviders(['google', 'google'])).toThrow('Invalid signInProviders')
  })

  it('rejects a value that is not a list', () => {
    expect(() => parseSignInProviders('google')).toThrow('Invalid signInProviders')
  })
})
