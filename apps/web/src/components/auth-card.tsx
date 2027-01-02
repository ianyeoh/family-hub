import type { ReactNode } from 'react'
import { BrandMark } from './brand-mark'

export function AuthCard({
  children,
  top = false,
}: {
  children: ReactNode
  top?: boolean
}): React.JSX.Element {
  return (
    <main className="auth-page" data-top={top}>
      <div className="auth-card">
        <BrandMark />
        {children}
      </div>
    </main>
  )
}
