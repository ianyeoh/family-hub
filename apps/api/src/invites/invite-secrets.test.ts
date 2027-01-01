import { isInviteToken, PASSWORD_MIN_LENGTH } from '@family-hub/core'
import { describe, expect, it } from 'vitest'
import { hashInviteToken, newInviteToken, newTemporaryPassword } from './invite-secrets'

describe('invite secrets', () => {
  it('generates tokens of 43 base64url characters that differ per call', () => {
    const first = newInviteToken()

    expect(isInviteToken(first)).toBe(true)
    expect(newInviteToken()).not.toBe(first)
  })

  it('hashes a token to 64 hex characters, stable per token', () => {
    const token = newInviteToken()

    expect(hashInviteToken(token)).toMatch(/^[0-9a-f]{64}$/)
    expect(hashInviteToken(token)).toBe(hashInviteToken(token))
  })

  it('generates a temporary password of 32 characters that meets the pool policy', () => {
    const password = newTemporaryPassword()

    expect(password).toHaveLength(32)
    expect(password.length).toBeGreaterThanOrEqual(PASSWORD_MIN_LENGTH)
    expect(newTemporaryPassword()).not.toBe(password)
  })
})
