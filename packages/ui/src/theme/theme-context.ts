import { createContext } from 'react'
import type { ThemePreference } from './theme-preference'

export type ThemeState = {
  preference: ThemePreference
  setPreference: (next: ThemePreference) => void
}

export const ThemeContext = createContext<ThemeState | null>(null)
