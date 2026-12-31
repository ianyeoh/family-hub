import { describe, expect, it } from 'vitest'
import { InvalidEntityIdError } from '../ids/invalid-entity-id-error'
import { isHouseholdId, isInviteId, isMemberId, toHouseholdId, toInviteId, toMemberId } from './ids'

const ULID = '01HZX3K9M2Q7R8S5T6V0W1XY2Z'

describe('branded ids', () => {
  it('recognises each id by its prefix', () => {
    expect(isHouseholdId(`hh_${ULID}`)).toBe(true)
    expect(isMemberId(`mem_${ULID}`)).toBe(true)
    expect(isInviteId(`inv_${ULID}`)).toBe(true)
    expect(isMemberId(`hh_${ULID}`)).toBe(false)
  })

  it('returns the value when it is valid', () => {
    expect(toHouseholdId(`hh_${ULID}`)).toBe(`hh_${ULID}`)
    expect(toMemberId(`mem_${ULID}`)).toBe(`mem_${ULID}`)
    expect(toInviteId(`inv_${ULID}`)).toBe(`inv_${ULID}`)
  })

  it('throws InvalidEntityIdError when the prefix is wrong', () => {
    expect(() => toHouseholdId(`mem_${ULID}`)).toThrow(InvalidEntityIdError)
    expect(() => toMemberId('x')).toThrow(InvalidEntityIdError)
    expect(() => toInviteId('x')).toThrow(InvalidEntityIdError)
  })
})
