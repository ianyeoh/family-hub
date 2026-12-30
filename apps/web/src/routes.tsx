import { createBrowserRouter, type RouteObject } from 'react-router'
import { AppShell } from './components/app-shell'

export const appRoutes: RouteObject[] = [
  {
    Component: AppShell,
    HydrateFallback: () => null,
    children: [
      {
        path: '/',
        lazy: async () => ({
          Component: (await import('./screens/home/home-screen')).HomeScreen,
        }),
      },
    ],
  },
]

export const appRouter = createBrowserRouter(appRoutes)
