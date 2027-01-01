import { createContext, useContext } from 'react'
import type { WebConfig } from './load-web-config'

export const WebConfigContext = createContext<WebConfig | null>(null)

export function useWebConfig(): WebConfig {
  const value = useContext(WebConfigContext)
  if (value === null) throw new Error('useWebConfig needs a WebConfigContext')
  return value
}
