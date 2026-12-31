import { describe, expect, it } from 'vitest'
import { InvalidEntityIdError } from '@family-hub/core'
import { memberKey, memberSortKeyPrefix } from './member-key'

const ULID = '01HZX3K9M2Q7R8S5T6V0W1XY2Z'

describe('memberKey', () => {
  it('builds the household partition and member sort key', () => {
    expect(memberKey(`hh_${ULID}`, `mem_${ULID}`)).toEqual({
      pk: `HH#hh_${ULID}`,
      sk: `MEMBER#mem_${ULID}`,
    })
  })

  it('throws InvalidEntityIdError for a member id given as household id', () => {
    expect(() => memberKey(`mem_${ULID}`, `mem_${ULID}`)).toThrow(InvalidEntityIdError)
  })

  it('throws InvalidEntityIdError for a household id given as member id', () => {
    expect(() => memberKey(`hh_${ULID}`, `hh_${ULID}`)).toThrow(InvalidEntityIdError)
  })

  it('builds the member sort key prefix', () => {
    expect(memberSortKeyPrefix()).toBe('MEMBER#')
  })
})
