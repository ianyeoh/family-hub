import { describe, expect, it } from 'vitest'
import { InvalidEntityIdError } from '@family-hub/core'
import { inviteTokenIndexKey } from './invite-token-index-key'

const ULID = '01HZX3K9M2Q7R8S5T6V0W1XY2Z'
const HASH = 'a'.repeat(64)

describe('inviteTokenIndexKey', () => {
  it('builds the token partition and household sort key', () => {
    expect(inviteTokenIndexKey(HASH, `hh_${ULID}`)).toEqual({
      gsi1pk: `INVITE#${HASH}`,
      gsi1sk: `HH#hh_${ULID}`,
    })
  })

  it('throws InvalidEntityIdError for a member id given as household id', () => {
    expect(() => inviteTokenIndexKey(HASH, `mem_${ULID}`)).toThrow(InvalidEntityIdError)
  })

  it('throws for a token hash that is not 64 lower-case hex characters', () => {
    expect(() => inviteTokenIndexKey('ABC', `hh_${ULID}`)).toThrow(Error)
  })
})
