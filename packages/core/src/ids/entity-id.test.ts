import { describe, expect, it } from 'vitest'
import { isEntityId } from './entity-id'

const ULID = '01HZX3K9M2Q7R8S5T6V0W1XY2Z'

describe('isEntityId', () => {
  it('accepts hh_ plus a 26 character ulid', () => {
    expect(isEntityId('hh', `hh_${ULID}`)).toBe(true)
  })

  it('rejects a wrong prefix', () => {
    expect(isEntityId('hh', `mem_${ULID}`)).toBe(false)
  })

  it('rejects lower-case characters', () => {
    expect(isEntityId('hh', `hh_${ULID.toLowerCase()}`)).toBe(false)
  })

  it.each(['I', 'L', 'O', 'U'])('rejects %s', (letter) => {
    expect(isEntityId('hh', `hh_${ULID.slice(0, 25)}${letter}`)).toBe(false)
  })

  it.each([25, 27])('rejects %i character ids', (length) => {
    expect(isEntityId('hh', `hh_${'0'.repeat(length)}`)).toBe(false)
  })
})
