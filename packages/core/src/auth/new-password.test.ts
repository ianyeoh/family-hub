import { describe, expect, it } from 'vitest'
import { checkNewPassword, PASSWORD_MIN_LENGTH } from './new-password'

describe('FH-41 new password check', () => {
  it('requires 12 characters', () => {
    expect(PASSWORD_MIN_LENGTH).toBe(12)
  })

  it('reports too short when the password has fewer than 12 characters', () => {
    expect(checkNewPassword('a'.repeat(11), 'a'.repeat(11))).toBe('tooShort')
  })

  it('reports mismatch when the entries differ', () => {
    expect(checkNewPassword('a'.repeat(12), 'a'.repeat(11) + 'b')).toBe('mismatch')
  })

  it('reports too short before mismatch when both fail', () => {
    expect(checkNewPassword('short', 'other')).toBe('tooShort')
  })

  it('accepts 12 matching characters', () => {
    expect(checkNewPassword('a'.repeat(12), 'a'.repeat(12))).toBeNull()
  })
})
