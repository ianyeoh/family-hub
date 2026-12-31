const SRGB_LINEAR_THRESHOLD = 0.04045
const RED_WEIGHT = 0.2126
const GREEN_WEIGHT = 0.7152
const BLUE_WEIGHT = 0.0722
const LUMINANCE_OFFSET = 0.05
const CHANNEL_MAX = 255

function expandShortHex(hex: string): string {
  return hex.length === 3 ? hex.replace(/./g, '$&$&') : hex
}

function toLinear(channel: number): number {
  const scaled = channel / CHANNEL_MAX
  return scaled <= SRGB_LINEAR_THRESHOLD ? scaled / 12.92 : ((scaled + 0.055) / 1.055) ** 2.4
}

function relativeLuminance(colour: string): number {
  const hex = expandShortHex(colour.replace('#', ''))
  const [red, green, blue] = [0, 2, 4].map((start) =>
    toLinear(parseInt(hex.slice(start, start + 2), 16)),
  )
  return RED_WEIGHT * (red ?? 0) + GREEN_WEIGHT * (green ?? 0) + BLUE_WEIGHT * (blue ?? 0)
}

export function contrastRatio(foreground: string, background: string): number {
  const [lighter, darker] = [relativeLuminance(foreground), relativeLuminance(background)].sort(
    (a, b) => b - a,
  )
  return ((lighter ?? 0) + LUMINANCE_OFFSET) / ((darker ?? 0) + LUMINANCE_OFFSET)
}
