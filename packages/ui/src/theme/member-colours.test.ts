import { describe, expect, it } from 'vitest'
import { MEMBER_COLOURS, resolveMemberColour } from './member-colours'

describe('FH-21 member colours', () => {
  it('has exactly 8 entries with distinct hex values', () => {
    expect(MEMBER_COLOURS).toHaveLength(8)
    expect(new Set(MEMBER_COLOURS.map(({ hex }) => hex)).size).toBe(8)
  })

  it('resolves the teal hex to teal', () => {
    const teal = MEMBER_COLOURS.find(({ name }) => name === 'teal')

    expect(resolveMemberColour(teal?.hex ?? '')).toBe('teal')
  })

  it('returns null for a hex that is not a member colour', () => {
    expect(resolveMemberColour('#123456')).toBeNull()
  })

  it('returns null for an upper-case hex', () => {
    const [first] = MEMBER_COLOURS

    expect(resolveMemberColour(first?.hex.toUpperCase() ?? '')).toBeNull()
  })

  it('gives every member a different shape', () => {
    expect(new Set(MEMBER_COLOURS.map(({ shape }) => shape)).size).toBe(8)
  })
})
