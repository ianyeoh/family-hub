import {
  hexToRgb,
  hslToRgb,
  labDistance,
  luminance,
  rgbToHex,
  rgbToHsl,
  contrastRatio,
} from './colour-math'

export { contrastRatio }

export type MemberColour = string

export const MEMBER_COLOUR_PATTERN = /^#[0-9a-f]{6}$/
export const MEMBER_SURFACES = ['#fffcf7', '#f5f0e6', '#211d19', '#171411'] as const
export const MEMBER_MIN_CONTRAST = 3
export const DEFAULT_MEMBER_COLOUR = '#2967bd'

const LIGHTNESS_STEP = 0.001
const STEPS = 1000
const HUES = 24
const HUE_STEP = 360 / HUES
const SUGGEST_SATURATION = 0.65
const SUGGEST_LIGHTNESS = 0.4
const DEFAULT_HUE = 215

export function passesMemberContrast(hex: string): boolean {
  return MEMBER_SURFACES.every((surface) => contrastRatio(hex, surface) >= MEMBER_MIN_CONTRAST)
}

export function adjustMemberColour(hex: string): string {
  if (passesMemberContrast(hex)) return hex
  const [hue, saturation, lightness] = rgbToHsl(hexToRgb(hex))
  for (let step = 1; step <= STEPS; step += 1) {
    for (const direction of [-1, 1]) {
      const next = lightness + direction * step * LIGHTNESS_STEP
      if (next < 0 || next > 1) continue
      const candidate = rgbToHex(hslToRgb([hue, saturation, next]))
      if (passesMemberContrast(candidate)) return candidate
    }
  }
  return hex
}

export function memberTextColour(hex: string): '#000000' | '#ffffff' {
  return luminance(hex) > Math.sqrt(1.05 * 0.05) - 0.05 ? '#000000' : '#ffffff'
}

export function colourDistance(first: string, second: string): number {
  return labDistance(first, second)
}

function nearest(candidate: string, existing: readonly string[]): number {
  return Math.min(...existing.map((colour) => colourDistance(candidate, colour)))
}

export function suggestMemberColour(existing: readonly string[]): string {
  const hues = Array.from({ length: HUES }, (_, index) => (DEFAULT_HUE + index * HUE_STEP) % 360)
  const candidates = hues.map((hue) =>
    adjustMemberColour(rgbToHex(hslToRgb([hue, SUGGEST_SATURATION, SUGGEST_LIGHTNESS]))),
  )
  if (existing.length === 0) return candidates[0] ?? DEFAULT_MEMBER_COLOUR
  return candidates.reduce((best, candidate) =>
    nearest(candidate, existing) > nearest(best, existing) ? candidate : best,
  )
}
