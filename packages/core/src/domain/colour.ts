export const MEMBER_COLOURS = [
  '#a83412',
  '#a47500',
  '#2d5d9a',
  '#2f86c4',
  '#9b3875',
  '#677a99',
  '#5b40a9',
  '#227b62',
] as const

export type Colour = (typeof MEMBER_COLOURS)[number]

export function isColour(value: unknown): value is Colour {
  return MEMBER_COLOURS.some((colour) => colour === value)
}
