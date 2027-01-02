export type Rgb = readonly [number, number, number]
export type Hsl = readonly [number, number, number]

const BYTE = 255
const HEX_RADIX = 16

export function hexToRgb(hex: string): Rgb {
  const channel = (start: number): number => parseInt(hex.slice(start, start + 2), HEX_RADIX)
  return [channel(1), channel(3), channel(5)]
}

export function rgbToHex([red, green, blue]: Rgb): string {
  const part = (value: number): string => value.toString(HEX_RADIX).padStart(2, '0')
  return `#${part(red)}${part(green)}${part(blue)}`
}

function linear(value: number): number {
  const unit = value / BYTE
  return unit <= 0.04045 ? unit / 12.92 : ((unit + 0.055) / 1.055) ** 2.4
}

export function luminance(hex: string): number {
  const [red, green, blue] = hexToRgb(hex)
  return 0.2126 * linear(red) + 0.7152 * linear(green) + 0.0722 * linear(blue)
}

export function contrastRatio(first: string, second: string): number {
  const a = luminance(first)
  const b = luminance(second)
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
}

export function rgbToHsl([red, green, blue]: Rgb): Hsl {
  const r = red / BYTE
  const g = green / BYTE
  const b = blue / BYTE
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const lightness = (max + min) / 2
  if (max === min) return [0, 0, lightness]
  const delta = max - min
  const saturation = lightness > 0.5 ? delta / (2 - max - min) : delta / (max + min)
  const sector =
    max === r
      ? (g - b) / delta + (g < b ? 6 : 0)
      : max === g
        ? (b - r) / delta + 2
        : (r - g) / delta + 4
  return [sector * 60, saturation, lightness]
}

export function hslToRgb([hue, saturation, lightness]: Hsl): Rgb {
  const spread = saturation * Math.min(lightness, 1 - lightness)
  const channel = (offset: number): number => {
    const k = (offset + hue / 30) % 12
    const value = lightness - spread * Math.max(-1, Math.min(k - 3, 9 - k, 1))
    return Math.round(value * BYTE)
  }
  return [channel(0), channel(8), channel(4)]
}

function toLinearLab(hex: string): readonly [number, number, number] {
  const [r, g, b] = hexToRgb(hex)
  const [red, green, blue] = [linear(r), linear(g), linear(b)]
  const x = (0.4124 * red + 0.3576 * green + 0.1805 * blue) / 0.95047
  const y = 0.2126 * red + 0.7152 * green + 0.0722 * blue
  const z = (0.0193 * red + 0.1192 * green + 0.9505 * blue) / 1.08883
  const f = (value: number): number =>
    value > 0.008856 ? Math.cbrt(value) : 7.787 * value + 16 / 116
  return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))]
}

export function labDistance(first: string, second: string): number {
  const a = toLinearLab(first)
  const b = toLinearLab(second)
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
}

export type Hsv = readonly [number, number, number]

export function hexToHsv(hex: string): Hsv {
  const [red, green, blue] = hexToRgb(hex).map((value) => value / BYTE)
  const r = red ?? 0
  const g = green ?? 0
  const b = blue ?? 0
  const max = Math.max(r, g, b)
  const delta = max - Math.min(r, g, b)
  const [hue] = rgbToHsl(hexToRgb(hex))
  return [hue, max === 0 ? 0 : delta / max, max]
}

export function hsvToHex([hue, saturation, value]: Hsv): string {
  const lightness = value * (1 - saturation / 2)
  const denominator = Math.min(lightness, 1 - lightness)
  const hslSaturation = denominator === 0 ? 0 : (value - lightness) / denominator
  return rgbToHex(hslToRgb([hue, hslSaturation, lightness]))
}
