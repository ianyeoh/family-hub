export type ThemePreference = 'system' | 'light' | 'dark'

export const THEME_STORAGE_KEY = 'fh.theme'

export function parseThemePreference(raw: string | null): ThemePreference {
  return raw === 'light' || raw === 'dark' ? raw : 'system'
}
