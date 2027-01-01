import { describe, expect, it } from 'vitest'
import { isInviteToken } from './invite-token'

describe('isInviteToken', () => {
  it('accepts 43 base64url characters', () => {
    expect(isInviteToken('A'.repeat(43))).toBe(true)
    expect(isInviteToken(`${'a-_'.repeat(14)}Z`)).toBe(true)
  })

  it.each(['', 'A'.repeat(42), 'A'.repeat(44), `${'A'.repeat(42)}=`, `${'A'.repeat(42)}+`])(
    'refuses %j',
    (value) => {
      expect(isInviteToken(value)).toBe(false)
    },
  )
})
