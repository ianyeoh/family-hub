import type { ThemePreference } from './theme-preference'

export type ResolvedTheme = 'light' | 'dark'

export const THEME_COLOURS: Record<ResolvedTheme, string> = {
  light: '#f5f0e6',
  dark: '#171411',
}

const THEME_COLOUR_META = 'meta[name="theme-color"]'

export function resolveTheme(preference: ThemePreference, deviceIsDark: boolean): ResolvedTheme {
  if (preference === 'system') return deviceIsDark ? 'dark' : 'light'
  return preference
}

export function applyThemeColour(doc: Document, theme: ResolvedTheme): void {
  doc.querySelector(THEME_COLOUR_META)?.setAttribute('content', THEME_COLOURS[theme])
}
