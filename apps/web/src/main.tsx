import { createApiClient } from '@family-hub/api-client'
import { applyStoredTheme, ThemeProvider } from '@family-hub/ui'
import '@family-hub/ui/theme.css'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router/dom'
import './app.css'
import './auth.css'
import './household.css'
import { AppProviders } from './app-providers'
import { claimLocalData } from './auth/claim-local-data'
import { clearLocalData } from './auth/clear-local-data'
import { readClientId } from './auth/client-id'
import { createTokenStore } from './auth/token-store'
import { loadWebConfig } from './config/load-web-config'
import { appRouter } from './routes'
import { SessionErrorScreen } from './screens/session-error/session-error-screen'

const root = document.getElementById('root')

applyStoredTheme()

function boundFetch(): typeof fetch {
  return (input, init) => window.fetch(input, init)
}

async function start(rootElement: HTMLElement): Promise<void> {
  const reactRoot = createRoot(rootElement)
  try {
    const config = await loadWebConfig(boundFetch())
    const tokens = createTokenStore({
      userPoolId: config.cognitoUserPoolId,
      clientId: config.cognitoClientId,
      fetch: boundFetch(),
      persistentStorage: window.localStorage,
    })
    const api = createApiClient({
      baseUrl: config.apiBaseUrl,
      fetch: boundFetch(),
      getAccessToken: () => tokens.getAccessToken(),
      clientId: readClientId(window.localStorage),
    })
    reactRoot.render(
      <ThemeProvider>
        <AppProviders
          config={config}
          tokens={tokens}
          api={api}
          clearLocalData={clearLocalData}
          claimLocalData={claimLocalData}
        >
          <RouterProvider router={appRouter} />
        </AppProviders>
      </ThemeProvider>,
    )
  } catch {
    reactRoot.render(
      <ThemeProvider>
        <SessionErrorScreen
          onRetry={() => {
            window.location.reload()
          }}
        />
      </ThemeProvider>,
    )
  }
}

if (root) void start(root)
