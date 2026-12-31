import { afterEach, describe, expect, it, vi } from 'vitest'
import { applyStoredTheme } from './apply-stored-theme'

afterEach(() => {
  vi.restoreAllMocks()
  localStorage.clear()
  document.documentElement.removeAttribute('data-theme')
})

describe('FH-21 apply stored theme', () => {
  it('applies the stored dark preference to the document element', () => {
    localStorage.setItem('fh.theme', 'dark')

    applyStoredTheme()

    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
  })

  it('leaves data-theme unset when nothing is stored', () => {
    applyStoredTheme()

    expect(document.documentElement.hasAttribute('data-theme')).toBe(false)
  })

  it('leaves data-theme unset when storage cannot be read', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })

    applyStoredTheme()

    expect(document.documentElement.hasAttribute('data-theme')).toBe(false)
  })
})
