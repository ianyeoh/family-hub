import type { ApiClient } from '@family-hub/api-client'
import { createContext, useContext } from 'react'

export const ApiContext = createContext<ApiClient | null>(null)

export function useApi(): ApiClient {
  const value = useContext(ApiContext)
  if (value === null) throw new Error('useApi needs an ApiContext provider')
  return value
}
