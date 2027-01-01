import { createBrowserRouter, type RouteObject } from 'react-router'
import { AppShell } from './components/app-shell'
import { SessionGuard } from './components/session-guard'

export const appRoutes: RouteObject[] = [
  {
    path: '/signed-out',
    HydrateFallback: () => null,
    lazy: async () => ({
      Component: (await import('./screens/signed-out/signed-out-screen')).SignedOutScreen,
    }),
  },
  {
    Component: SessionGuard,
    HydrateFallback: () => null,
    children: [
      {
        Component: AppShell,
        children: [
          {
            path: '/',
            lazy: async () => ({
              Component: (await import('./screens/home/home-screen')).HomeScreen,
            }),
          },
          {
            path: '/settings',
            lazy: async () => ({
              Component: (await import('./screens/settings/settings-screen')).SettingsScreen,
            }),
          },
        ],
      },
    ],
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
]

export const appRouter = createBrowserRouter(appRoutes)
