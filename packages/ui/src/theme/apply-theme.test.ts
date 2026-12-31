import { describe, expect, it } from 'vitest'
import { applyTheme } from './apply-theme'

describe('FH-21 apply theme', () => {
  it('sets data-theme to dark when the preference is dark', () => {
    const root = document.createElement('html')

    applyTheme(root, 'dark')

    expect(root.getAttribute('data-theme')).toBe('dark')
  })

  it('sets data-theme to light when the preference is light', () => {
    const root = document.createElement('html')

    applyTheme(root, 'light')

    expect(root.getAttribute('data-theme')).toBe('light')
  })

  it('removes data-theme when the preference is system', () => {
    const root = document.createElement('html')
    root.setAttribute('data-theme', 'dark')

    applyTheme(root, 'system')

    expect(root.hasAttribute('data-theme')).toBe(false)
  })
})
