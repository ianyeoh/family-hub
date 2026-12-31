import { describe, expect, it } from 'vitest'
import { InvalidEntityIdError } from '@family-hub/core'
import { profileKey, profileSortKeyPrefix } from './profile-key'

const ULID = '01HZX3K9M2Q7R8S5T6V0W1XY2Z'

describe('profileKey', () => {
  it('builds the household partition and profile sort key', () => {
    expect(profileKey(`hh_${ULID}`, `mem_${ULID}`)).toEqual({
      pk: `HH#hh_${ULID}`,
      sk: `PROFILE#mem_${ULID}`,
    })
  })

  it('throws InvalidEntityIdError for a member id given as household id', () => {
    expect(() => profileKey(`mem_${ULID}`, `mem_${ULID}`)).toThrow(InvalidEntityIdError)
  })

  it('builds the profile sort key prefix', () => {
    expect(profileSortKeyPrefix()).toBe('PROFILE#')
  })
})
