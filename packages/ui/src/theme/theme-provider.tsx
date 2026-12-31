import { useCallback, useEffect, useMemo, useState, type ReactElement, type ReactNode } from 'react'
import { applyTheme } from './apply-theme'
import { followThemeColour } from './follow-theme-colour'
import { ThemeContext } from './theme-context'
import type { ThemePreference } from './theme-preference'
import { readStoredTheme, writeStoredTheme } from './stored-theme'

function ThemeProvider({ children }: { children: ReactNode }): ReactElement {
  const [preference, setCurrent] = useState<ThemePreference>(readStoredTheme)
  const setPreference = useCallback((next: ThemePreference): void => {
    writeStoredTheme(next)
    setCurrent(next)
  }, [])
  const state = useMemo(() => ({ preference, setPreference }), [preference, setPreference])

  useEffect(() => {
    applyTheme(document.documentElement, preference)
    return followThemeColour(document, preference)
  }, [preference])

  return <ThemeContext value={state}>{children}</ThemeContext>
}

export { ThemeProvider }
