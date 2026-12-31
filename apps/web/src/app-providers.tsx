import type { ApiClient } from '@family-hub/api-client'
import type { ReactNode } from 'react'
import { SessionProvider } from './auth/session-provider'
import type { TokenStore } from './auth/token-store'
import type { WebConfig } from './config/load-web-config'
import { WebConfigContext } from './config/web-config-context'

export type AppProvidersProps = {
  config: WebConfig
  tokens: TokenStore
  api: ApiClient
  clearLocalData: () => Promise<void>
  children: ReactNode
}

export function AppProviders({
  config,
  tokens,
  api,
  clearLocalData,
  children,
}: AppProvidersProps): React.JSX.Element {
  return (
    <WebConfigContext.Provider value={config}>
      <SessionProvider tokens={tokens} api={api} clearLocalData={clearLocalData}>
        {children}
      </SessionProvider>
    </WebConfigContext.Provider>
  )
}
