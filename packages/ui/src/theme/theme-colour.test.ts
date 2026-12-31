import { afterEach, describe, expect, it } from 'vitest'
import { applyThemeColour, resolveTheme, THEME_COLOURS } from './theme-colour'

afterEach(() => {
  document.head.innerHTML = ''
})

describe('FH-21 theme colour', () => {
  it('resolves system to dark on a dark device and to light otherwise', () => {
    expect([resolveTheme('system', true), resolveTheme('system', false)]).toEqual(['dark', 'light'])
  })

  it('resolves a manual choice whatever the device does', () => {
    expect([resolveTheme('light', true), resolveTheme('dark', false)]).toEqual(['light', 'dark'])
  })

  it('sets the theme-color meta to the dark background', () => {
    document.head.innerHTML = '<meta name="theme-color" content="#f5f0e6" />'

    applyThemeColour(document, 'dark')

    expect(document.querySelector('meta[name="theme-color"]')?.getAttribute('content')).toBe(
      THEME_COLOURS.dark,
    )
  })

  it('does nothing when the page has no theme-color meta', () => {
    expect(() => {
      applyThemeColour(document, 'dark')
    }).not.toThrow()
  })
})
