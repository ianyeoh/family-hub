import { describe, expect, it } from 'vitest'
import { InvalidEntityIdError } from '@family-hub/core'
import { householdKey } from './household-key'

const ULID = '01HZX3K9M2Q7R8S5T6V0W1XY2Z'

describe('householdKey', () => {
  it('builds the partition and META sort key', () => {
    expect(householdKey(`hh_${ULID}`)).toEqual({ pk: `HH#hh_${ULID}`, sk: 'META' })
  })

  it('throws InvalidEntityIdError for a member id given as household id', () => {
    expect(() => householdKey(`mem_${ULID}`)).toThrow(InvalidEntityIdError)
  })
})
