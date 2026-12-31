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
      ...(import.meta.env.DEV
        ? [
            {
              path: '/__states',
              lazy: async () => ({
                Component: (await import('./dev/state-gallery')).StateGallery,
              }),
            },
          ]
        : []),
    ],
  },
]

export const appRouter = createBrowserRouter(appRoutes)
