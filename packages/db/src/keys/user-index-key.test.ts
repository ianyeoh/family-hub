import { describe, expect, it } from 'vitest'
import { AppError, InvalidEntityIdError } from '@family-hub/core'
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

  it.each(['has space', 'a#b', 'line\nbreak', 'x'.repeat(129)])(
    'throws VALIDATION_FAILED for the malformed login id %j',
    (userId) => {
      expect(() => userIndexPartition(userId)).toThrow(AppError)
    },
  )

  it('accepts a Cognito sub in uuid form', () => {
    expect(userIndexPartition('11111111-2222-4333-8444-555555555555')).toBe(
      'USER#11111111-2222-4333-8444-555555555555',
    )
  })
})
