import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router/dom'
import '@family-hub/ui/theme.css'
import './app.css'
import { appRouter } from './routes'

const root = document.getElementById('root')

if (root) createRoot(root).render(<RouterProvider router={appRouter} />)
