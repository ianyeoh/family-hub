export type MemberColourName =
  'poppy' | 'ochre' | 'cobalt' | 'sky' | 'plum' | 'slate' | 'violet' | 'teal'

export type MemberColour = {
  readonly name: MemberColourName
  readonly hex: string
  readonly shape: string
}

export const MEMBER_COLOURS: readonly MemberColour[] = [
  { name: 'poppy', hex: '#a83412', shape: 'circle(50%)' },
  { name: 'ochre', hex: '#a47500', shape: 'inset(0)' },
  { name: 'cobalt', hex: '#2d5d9a', shape: 'polygon(50% 0, 100% 50%, 50% 100%, 0 50%)' },
  { name: 'sky', hex: '#2f86c4', shape: 'polygon(50% 0, 100% 100%, 0 100%)' },
  {
    name: 'plum',
    hex: '#9b3875',
    shape:
      'polygon(35% 0, 65% 0, 65% 35%, 100% 35%, 100% 65%, 65% 65%, 65% 100%, 35% 100%, 35% 65%, 0 65%, 0 35%, 35% 35%)',
  },
  { name: 'slate', hex: '#677a99', shape: 'polygon(0 0, 100% 0, 50% 100%)' },
  {
    name: 'violet',
    hex: '#5b40a9',
    shape: 'polygon(25% 0, 75% 0, 100% 50%, 75% 100%, 25% 100%, 0 50%)',
  },
  { name: 'teal', hex: '#227b62', shape: 'polygon(0 25%, 100% 25%, 100% 75%, 0 75%)' },
]

export function findMemberColour(colour: string): MemberColour | null {
  return MEMBER_COLOURS.find(({ hex }) => hex === colour) ?? null
}

export function resolveMemberColour(colour: string): MemberColourName | null {
  return findMemberColour(colour)?.name ?? null
}
