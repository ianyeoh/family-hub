import { useContext } from 'react'
import { ThemeContext, type ThemeState } from './theme-context'

export function useOptionalTheme(): ThemeState | null {
  return useContext(ThemeContext)
}

export function useTheme(): ThemeState {
  const state = useOptionalTheme()
  if (state === null) throw new Error('useTheme needs a ThemeProvider')
  return state
}
