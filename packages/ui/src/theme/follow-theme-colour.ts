import type { ThemePreference } from './theme-preference'
import { applyThemeColour, resolveTheme } from './theme-colour'

const DARK_DEVICE_QUERY = '(prefers-color-scheme: dark)'

function watchDevice(onChange: () => void): { isDark: () => boolean; stop: () => void } {
  if (typeof window.matchMedia !== 'function') return { isDark: () => false, stop: () => undefined }
  const device = window.matchMedia(DARK_DEVICE_QUERY)
  device.addEventListener('change', onChange)
  return {
    isDark: () => device.matches,
    stop: (): void => {
      device.removeEventListener('change', onChange)
    },
  }
}

export function followThemeColour(doc: Document, preference: ThemePreference): () => void {
  const update = (): void => {
    applyThemeColour(doc, resolveTheme(preference, device.isDark()))
  }
  const device = watchDevice(update)

  update()
  return device.stop
}
