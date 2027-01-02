export type MemberColourName =
  'orange' | 'ochre' | 'cobalt' | 'sky' | 'purple' | 'slate' | 'violet' | 'teal'

export type MemberColour = {
  readonly name: MemberColourName
  readonly hex: string
}

export const MEMBER_COLOURS: readonly MemberColour[] = [
  { name: 'orange', hex: '#b4560a' },
  { name: 'ochre', hex: '#b27a00' },
  { name: 'cobalt', hex: '#2d5d9a' },
  { name: 'sky', hex: '#2f86c4' },
  { name: 'purple', hex: '#7b3fb0' },
  { name: 'slate', hex: '#677a99' },
  { name: 'violet', hex: '#5838b4' },
  { name: 'teal', hex: '#227b62' },
]

export function findMemberColour(colour: string): MemberColour | null {
  return MEMBER_COLOURS.find(({ hex }) => hex === colour) ?? null
}

export function resolveMemberColour(colour: string): MemberColourName | null {
  return findMemberColour(colour)?.name ?? null
}
