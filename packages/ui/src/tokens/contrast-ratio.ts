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
  const channel = (start: number): number => toLinear(parseInt(hex.slice(start, start + 2), 16))
  return RED_WEIGHT * channel(0) + GREEN_WEIGHT * channel(2) + BLUE_WEIGHT * channel(4)
}

export function contrastRatio(foreground: string, background: string): number {
  const first = relativeLuminance(foreground)
  const second = relativeLuminance(background)
  return (Math.max(first, second) + LUMINANCE_OFFSET) / (Math.min(first, second) + LUMINANCE_OFFSET)
}
