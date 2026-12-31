import { describe, expect, it } from 'vitest'
import { fromChannelSegment, toChannelSegment } from './channel-segment'

const ULID = '01HZX3K9M2Q7R8S5T6V0W1XY2Z'

describe('channel segment', () => {
  it('maps hh_ plus a ulid to hh- plus the ulid', () => {
    expect(toChannelSegment(`hh_${ULID}`)).toBe(`hh-${ULID}`)
  })

  it('maps it back', () => {
    expect(fromChannelSegment(`hh-${ULID}`)).toBe(`hh_${ULID}`)
  })

  it('returns null for a segment with an underscore', () => {
    expect(fromChannelSegment(`hh_${ULID}`)).toBeNull()
  })

  it('returns null for a member id', () => {
    expect(fromChannelSegment(`mem-${ULID}`)).toBeNull()
  })

  it('throws for a household id that is not valid', () => {
    expect(() => toChannelSegment('mem_x')).toThrow()
  })
})
