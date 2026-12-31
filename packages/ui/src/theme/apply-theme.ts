import type { ThemePreference } from './theme-preference'

const THEME_ATTRIBUTE = 'data-theme'

export function applyTheme(root: HTMLElement, preference: ThemePreference): void {
  if (preference === 'system') {
    root.removeAttribute(THEME_ATTRIBUTE)
    return
  }
  root.setAttribute(THEME_ATTRIBUTE, preference)
}
