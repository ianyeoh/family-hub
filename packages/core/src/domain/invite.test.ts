import { describe, expect, it } from 'vitest'
import { getInviteStatus, inviteRef, type Invite } from './invite'
import type { HouseholdId, InviteId } from './ids'

const NOW = '2026-01-01T00:00:00.000Z'
const PAST = '2025-12-31T23:59:59.999Z'
const FUTURE = '2026-01-01T00:00:00.001Z'

describe('getInviteStatus', () => {
  it.each(['open', 'claimed'] as const)(
    'returns expired for a %s invite at or past expiry',
    (status) => {
      expect(getInviteStatus({ status, expiresAt: PAST }, NOW)).toBe('expired')
      expect(getInviteStatus({ status, expiresAt: NOW }, NOW)).toBe('expired')
    },
  )

  it.each(['open', 'claimed'] as const)('keeps a %s invite before expiry', (status) => {
    expect(getInviteStatus({ status, expiresAt: FUTURE }, NOW)).toBe(status)
  })

  it.each(['used', 'revoked'] as const)('keeps %s after expiry', (status) => {
    expect(getInviteStatus({ status, expiresAt: PAST }, NOW)).toBe(status)
  })
})

describe('inviteRef', () => {
  const base = {
    id: 'inv_01HZX3K8M5N7P9Q2R4S6T8V0WA' as InviteId,
    householdId: 'hh_01HZX3K8M5N7P9Q2R4S6T8V0WA' as HouseholdId,
    tokenHash: 'a'.repeat(64),
  }

  it('is <hhId>/<inviteId> for kind member', () => {
    expect(
      inviteRef({ ...base, kind: 'member' } as Pick<
        Invite,
        'kind' | 'householdId' | 'id' | 'tokenHash'
      >),
    ).toBe(`${base.householdId}/${base.id}`)
  })

  it('is found/<sha256(token)> for kind found', () => {
    expect(inviteRef({ ...base, kind: 'found', householdId: null })).toBe(`found/${'a'.repeat(64)}`)
  })
})
