import { describe, expect, it } from 'vitest'
import { checkUsername } from './username'

describe('checkUsername', () => {
  it.each(['abc', 'a.b_c-d', 'A'.repeat(32), 'Maria2'])('accepts %s', (name) => {
    expect(checkUsername(name)).toBeNull()
  })

  it.each(['ab', 'a'.repeat(33), ''])('refuses the length of %j', (name) => {
    expect(checkUsername(name)).toBe('length')
  })

  it.each(['has space', 'maria@example.com', 'a@b.c', 'ünïcode', 'a/b'])(
    'refuses the characters of %s',
    (name) => {
      expect(checkUsername(name)).toBe('characters')
    },
  )

  it.each(['Google_123', 'google_abc', 'SignInWithApple_x1', 'SIGNINWITHAPPLE_x1'])(
    'refuses a name that starts with Google_ or SignInWithApple_: %s',
    (name) => {
      expect(checkUsername(name)).toBe('federated_prefix')
    },
  )

  it('accepts a name that only contains a provider prefix later', () => {
    expect(checkUsername('my_Google_name')).toBeNull()
  })
})
