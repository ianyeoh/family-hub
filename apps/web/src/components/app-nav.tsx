import { t } from '@family-hub/core'
import { NavLink } from 'react-router'

const NAV_ITEMS = [
  { to: '/', label: t('nav.today') },
  { to: '/settings', label: t('nav.settings') },
]

export function AppNav(): React.JSX.Element {
  return (
    <nav className="app-nav">
      {NAV_ITEMS.map((item) => (
        <NavLink key={item.to} to={item.to}>
          {item.label}
        </NavLink>
      ))}
    </nav>
  )
}
