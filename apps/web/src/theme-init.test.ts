import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { THEME_COLOURS } from '@family-hub/ui'
import SCRIPT from '../public/theme-init.js?raw'

const LIGHT_BAR = '#f5f0e6'

function runScript(source: string): void {
  const script = document.createElement('script')
  script.textContent = source
  document.head.append(script)
}

function runThemeInit(): void {
  runScript(SCRIPT)
}

function themeColour(): string | null | undefined {
  return document.querySelector('meta[name="theme-color"]')?.getAttribute('content')
}

function stubDeviceDark(isDark: boolean): void {
  runScript(
    `window.matchMedia = function (query) { return { matches: ${String(isDark)} && query.indexOf('dark') !== -1 } }`,
  )
}

beforeEach(() => {
  document.head.innerHTML = `<meta name="theme-color" content="${LIGHT_BAR}" />`
})

afterEach(() => {
  vi.restoreAllMocks()
  runScript('delete window.matchMedia')
  localStorage.clear()
  document.documentElement.removeAttribute('data-theme')
  document.head.innerHTML = `<meta name="theme-color" content="${LIGHT_BAR}" />`
})

describe('FH-21 theme init script', () => {
  it('sets data-theme to dark and the bar to dark when dark is stored', () => {
    localStorage.setItem('fh.theme', 'dark')

    runThemeInit()

    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
    expect(themeColour()).toBe(THEME_COLOURS.dark)
  })

  it('sets data-theme to light and the bar to light on a dark device when light is stored', () => {
    stubDeviceDark(true)
    localStorage.setItem('fh.theme', 'light')

    runThemeInit()

    expect(document.documentElement.getAttribute('data-theme')).toBe('light')
    expect(themeColour()).toBe(THEME_COLOURS.light)
  })

  it('leaves data-theme unset and follows the device for the bar when nothing is stored', () => {
    stubDeviceDark(true)

    runThemeInit()

    expect(document.documentElement.hasAttribute('data-theme')).toBe(false)
    expect(themeColour()).toBe(THEME_COLOURS.dark)
  })

  it('treats an unknown stored value as system', () => {
    localStorage.setItem('fh.theme', 'purple')

    runThemeInit()

    expect(document.documentElement.hasAttribute('data-theme')).toBe(false)
  })

  it('leaves the page alone when storage cannot be read', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })

    runThemeInit()

    expect(document.documentElement.hasAttribute('data-theme')).toBe(false)
    expect(themeColour()).toBe(LIGHT_BAR)
  })
})
