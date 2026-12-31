import { describe, expect, it } from 'vitest'
import { InvalidEntityIdError } from '@family-hub/core'
import { userIndexKey, userIndexPartition } from './user-index-key'

const ULID = '01HZX3K9M2Q7R8S5T6V0W1XY2Z'

describe('userIndexKey', () => {
  it('builds the login partition and household sort key', () => {
    expect(userIndexKey('user-1', `hh_${ULID}`)).toEqual({
      gsi1pk: 'USER#user-1',
      gsi1sk: `HH#hh_${ULID}`,
    })
  })

  it('throws InvalidEntityIdError for a member id given as household id', () => {
    expect(() => userIndexKey('user-1', `mem_${ULID}`)).toThrow(InvalidEntityIdError)
  })

  it('builds the login partition alone', () => {
    expect(userIndexPartition('user-1')).toBe('USER#user-1')
  })

  it('throws for an empty login id', () => {
    expect(() => userIndexPartition('')).toThrow(Error)
  })
})
