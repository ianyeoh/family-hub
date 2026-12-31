import { describe, expect, it } from 'vitest'
import { InvalidEntityIdError } from '@family-hub/core'
import { inviteKey } from './invite-key'

const ULID = '01HZX3K9M2Q7R8S5T6V0W1XY2Z'

describe('inviteKey', () => {
  it('builds the household partition and invite sort key', () => {
    expect(inviteKey(`hh_${ULID}`, `inv_${ULID}`)).toEqual({
      pk: `HH#hh_${ULID}`,
      sk: `INVITE#inv_${ULID}`,
    })
  })

  it('throws InvalidEntityIdError for a member id given as household id', () => {
    expect(() => inviteKey(`mem_${ULID}`, `inv_${ULID}`)).toThrow(InvalidEntityIdError)
  })

  it('throws InvalidEntityIdError for a member id given as invite id', () => {
    expect(() => inviteKey(`hh_${ULID}`, `mem_${ULID}`)).toThrow(InvalidEntityIdError)
  })
})
