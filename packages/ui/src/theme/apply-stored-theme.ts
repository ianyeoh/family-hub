import { applyTheme } from './apply-theme'
import { readStoredTheme } from './stored-theme'

export function applyStoredTheme(): void {
  applyTheme(document.documentElement, readStoredTheme())
}
