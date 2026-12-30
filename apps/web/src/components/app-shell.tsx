import { Outlet } from 'react-router'
import { AppNav } from './app-nav'

export function AppShell(): React.JSX.Element {
  return (
    <div className="app-shell">
      <AppNav />
      <Outlet />
    </div>
  )
}
