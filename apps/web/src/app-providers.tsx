import type { ApiClient } from '@family-hub/api-client'
import type { ReactNode } from 'react'
import { ApiContext } from './api/api-context'
import type { LocalDataOwner } from './documents/family-hub-database'
import { SessionProvider } from './auth/session-provider'
import type { TokenStore } from './auth/token-store'
import type { WebConfig } from './config/load-web-config'
import { WebConfigContext } from './config/web-config-context'

export type AppProvidersProps = {
  config: WebConfig
  tokens: TokenStore
  api: ApiClient
  clearLocalData: () => Promise<void>
  claimLocalData?: ((owner: LocalDataOwner) => Promise<void>) | undefined
  children: ReactNode
}

export function AppProviders({
  config,
  tokens,
  api,
  clearLocalData,
  claimLocalData,
  children,
}: AppProvidersProps): React.JSX.Element {
  return (
    <WebConfigContext.Provider value={config}>
      <ApiContext.Provider value={api}>
        <SessionProvider
          tokens={tokens}
          api={api}
          clearLocalData={clearLocalData}
          claimLocalData={claimLocalData}
        >
          {children}
        </SessionProvider>
      </ApiContext.Provider>
    </WebConfigContext.Provider>
  )
}
