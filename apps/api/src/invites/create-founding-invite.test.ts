import { isInviteToken } from '@family-hub/core'
import { describe, expect, it } from 'vitest'
import { createFoundingInvite, parseHours } from './create-founding-invite'
import { hashInviteToken } from './invite-secrets'

const NOW = '2026-01-01T00:00:00.000Z'

describe('createFoundingInvite', () => {
  it('builds an open invite of kind found with no household and the token hash', () => {
    const { token, invite } = createFoundingInvite(NOW, 24)

    expect(isInviteToken(token)).toBe(true)
    expect(invite).toMatchObject({
      kind: 'found',
      householdId: null,
      createdBy: null,
      status: 'open',
      tokenHash: hashInviteToken(token),
      expiresAt: '2026-01-02T00:00:00.000Z',
    })
  })
})

describe('parseHours', () => {
  it('defaults to 72', () => {
    expect(parseHours(undefined)).toBe(72)
  })

  it.each(['0', '169', '1.5', 'abc', ''])('refuses %j', (value) => {
    expect(() => parseHours(value)).toThrow('--hours')
  })

  it.each(['1', '168'])('accepts %s', (value) => {
    expect(parseHours(value)).toBe(Number(value))
  })
})
