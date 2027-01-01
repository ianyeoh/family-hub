import { describe, expect, it } from 'vitest'
import { cleanupInviteIndexKey } from './cleanup-invite-index-key'
import { foundInviteClaimantIndexKey, foundInviteKey } from './found-invite-key'
import { householdIndexKey } from './household-index-key'
import { joinRateLimitKey } from './join-rate-limit-key'
import { liveInviteKey } from './live-invite-key'

const HH = 'hh_01HZX3K8M5N7P9Q2R4S6T8V0WA'
const HASH = 'a'.repeat(64)
const CLAIMED_AT = '2026-01-01T00:00:00.000Z'

describe('invite key builders', () => {
  it('builds the found invite key and the claimant index key', () => {
    expect(foundInviteKey(HASH)).toEqual({ pk: `INVITE#${HASH}`, sk: 'INVITE#found' })
    expect(foundInviteClaimantIndexKey('maria.k')).toEqual({
      gsi1pk: 'USER#maria.k',
      gsi1sk: 'INVITE#found',
    })
  })

  it('builds the live invite key', () => {
    expect(liveInviteKey(HH)).toEqual({ pk: `HH#${HH}`, sk: 'INVITE#LIVE' })
  })

  it('builds the cleanup index key for a household and for found', () => {
    expect(cleanupInviteIndexKey(HH, CLAIMED_AT, 'inv_1')).toEqual({
      gsi2pk: `CLEANUP#${HH}`,
      gsi2sk: `${CLAIMED_AT}#inv_1`,
    })
    expect(cleanupInviteIndexKey('found', CLAIMED_AT, HASH).gsi2pk).toBe('CLEANUP#found')
  })

  it('builds the join rate limit key in the household partition or the found invite partition', () => {
    expect(joinRateLimitKey(HH, HASH, '2026010100')).toEqual({
      pk: `HH#${HH}`,
      sk: `RATE#JOIN#${HASH}#2026010100`,
    })
    expect(joinRateLimitKey(null, HASH, '2026010100')).toEqual({
      pk: `INVITE#${HASH}`,
      sk: 'RATE#JOIN#2026010100',
    })
  })

  it('builds the household index marker key', () => {
    expect(householdIndexKey(HH)).toEqual({
      pk: `HH#${HH}`,
      sk: 'INDEX',
      gsi2pk: 'HOUSEHOLDS',
      gsi2sk: `HH#${HH}`,
    })
  })

  it.each([
    ['a token hash', (): unknown => foundInviteKey('zz')],
    ['a username', (): unknown => foundInviteClaimantIndexKey('a b')],
    ['an hour', (): unknown => joinRateLimitKey(HH, HASH, '20260101')],
    ['a claimedAt', (): unknown => cleanupInviteIndexKey(HH, 'yesterday', 'inv_1')],
    ['a scope', (): unknown => cleanupInviteIndexKey('other', CLAIMED_AT, 'inv_1')],
    ['a household id', (): unknown => liveInviteKey('nope')],
  ])('refuses %s', (_name, build) => {
    expect(build).toThrow()
  })
})
