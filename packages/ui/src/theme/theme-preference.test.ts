import { describe, expect, it } from 'vitest'
import { parseThemePreference, THEME_STORAGE_KEY } from './theme-preference'

describe('FH-21 theme preference', () => {
  it('stores the preference under fh.theme', () => {
    expect(THEME_STORAGE_KEY).toBe('fh.theme')
  })

  it.each([null, 'x', 'system', ''])('falls back to system when the stored value is %j', (raw) => {
    expect(parseThemePreference(raw)).toBe('system')
  })

  it('returns dark when the stored value is dark', () => {
    expect(parseThemePreference('dark')).toBe('dark')
  })

  it('returns light when the stored value is light', () => {
    expect(parseThemePreference('light')).toBe('light')
  })
})
