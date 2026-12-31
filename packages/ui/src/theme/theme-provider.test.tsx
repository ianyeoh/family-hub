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

afterEach(() => {
  vi.restoreAllMocks()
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
})
