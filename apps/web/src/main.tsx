import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router/dom'
import { applyStoredTheme, ThemeProvider } from '@family-hub/ui'
import '@family-hub/ui/theme.css'
import './app.css'
import { appRouter } from './routes'

const root = document.getElementById('root')

applyStoredTheme()

if (root) {
  createRoot(root).render(
    <ThemeProvider>
      <RouterProvider router={appRouter} />
    </ThemeProvider>,
  )
}
