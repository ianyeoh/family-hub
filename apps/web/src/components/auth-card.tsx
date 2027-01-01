import type { ReactNode } from 'react'
import { BrandMark } from './brand-mark'

export function AuthCard({ children }: { children: ReactNode }): React.JSX.Element {
  return (
    <main className="auth-page">
      <div className="auth-card">
        <BrandMark />
        {children}
      </div>
    </main>
  )
}
