export const MEMBER_COLOURS = [
  '#b4560a',
  '#b27a00',
  '#2d5d9a',
  '#2f86c4',
  '#7b3fb0',
  '#677a99',
  '#5838b4',
  '#227b62',
] as const

export type Colour = (typeof MEMBER_COLOURS)[number]

export function isColour(value: unknown): value is Colour {
  return MEMBER_COLOURS.some((colour) => colour === value)
}
