import { describe, expect, it } from 'vitest'
import { SIGN_IN_PROVIDERS } from './sign-in-providers'

describe('FH-41 sign-in providers', () => {
  it('lists the closed set of providers in a fixed order', () => {
    expect(SIGN_IN_PROVIDERS).toEqual(['google', 'apple', 'microsoft'])
  })
})
