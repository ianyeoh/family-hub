import { act, cleanup, render, screen } from '@testing-library/react'
import type { ReactElement } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ThemeProvider } from './theme-provider'
import { useTheme } from './use-theme'

function Probe(): ReactElement {
  const { preference, setPreference } = useTheme()

  return (
    <button
      type="button"
      onClick={() => {
        setPreference('dark')
      }}
    >
      {preference}
    </button>
  )
}

function stubDeviceDark(isDark: boolean): void {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: isDark && query.includes('dark'),
    addEventListener: (): void => undefined,
    removeEventListener: (): void => undefined,
  }))
}

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  document.head.innerHTML = ''
  cleanup()
  localStorage.clear()
  document.documentElement.removeAttribute('data-theme')
})

describe('FH-21 theme provider', () => {
  it('stores dark and sets the attribute when the preference changes to dark', () => {
    render(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>,
    )

    act(() => {
      screen.getByRole('button').click()
    })

    expect(localStorage.getItem('fh.theme')).toBe('dark')
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
    expect(screen.getByRole('button').textContent).toBe('dark')
  })

  it('applies a stored light preference on mount', () => {
    localStorage.setItem('fh.theme', 'light')

    render(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>,
    )

    expect(document.documentElement.getAttribute('data-theme')).toBe('light')
    expect(screen.getByRole('button').textContent).toBe('light')
  })

  it('keeps the new preference for the session when storage rejects the write', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('full')
    })
    render(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>,
    )

    act(() => {
      screen.getByRole('button').click()
    })

    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
  })

  it('throws when the hook is used outside the provider', () => {
    expect(() => render(<Probe />)).toThrow('useTheme needs a ThemeProvider')
  })

  it('sets the browser bar colour to dark when the preference changes to dark', () => {
    stubDeviceDark(false)
    document.head.innerHTML = '<meta name="theme-color" content="#f5f0e6" />'
    render(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>,
    )

    act(() => {
      screen.getByRole('button').click()
    })

    expect(document.querySelector('meta[name="theme-color"]')?.getAttribute('content')).toBe(
      '#171411',
    )
  })

  it('sets the browser bar colour to dark on a dark device with nothing stored', () => {
    stubDeviceDark(true)
    document.head.innerHTML = '<meta name="theme-color" content="#f5f0e6" />'

    render(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>,
    )

    expect(document.querySelector('meta[name="theme-color"]')?.getAttribute('content')).toBe(
      '#171411',
    )
  })

  it('keeps the light bar colour when the browser cannot report the device theme', () => {
    vi.stubGlobal('matchMedia', undefined)
    document.head.innerHTML = '<meta name="theme-color" content="#f5f0e6" />'

    render(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>,
    )

    expect(document.querySelector('meta[name="theme-color"]')?.getAttribute('content')).toBe(
      '#f5f0e6',
    )
  })
})
