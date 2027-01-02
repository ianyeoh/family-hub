import { describe, expect, it } from 'vitest'
import { MEMBER_COLOURS, resolveMemberColour } from './member-colours'

describe('FH-21 member colours', () => {
  it('has exactly 8 entries with distinct hex values', () => {
    expect(MEMBER_COLOURS).toHaveLength(8)
    expect(new Set(MEMBER_COLOURS.map(({ hex }) => hex)).size).toBe(8)
  })

  it('lists the approved presets in order', () => {
    expect(MEMBER_COLOURS).toEqual([
      { name: 'orange', hex: '#b4560a' },
      { name: 'ochre', hex: '#c57800' },
      { name: 'cobalt', hex: '#124279' },
      { name: 'sky', hex: '#2f86c4' },
      { name: 'purple', hex: '#7b3fb0' },
      { name: 'slate', hex: '#677a99' },
      { name: 'violet', hex: '#6739cb' },
      { name: 'teal', hex: '#227b62' },
    ])
  })

  it('no longer offers the pink and the red', () => {
    const names: string[] = MEMBER_COLOURS.map(({ name }) => name)

    expect(names).not.toContain('plum')
    expect(names).not.toContain('poppy')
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

  it('gives no member a shape', () => {
    expect(MEMBER_COLOURS.every((member) => !('shape' in member))).toBe(true)
  })
})
