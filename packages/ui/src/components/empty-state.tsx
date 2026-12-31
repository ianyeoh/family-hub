import type { ReactElement } from 'react'
import { Button } from './button'

type EmptyStateProps = {
  title: string
  hint?: string
  actionLabel?: string
  onAction?: () => void
}

function EmptyState({ title, hint, actionLabel, onAction }: EmptyStateProps): ReactElement {
  return (
    <section className="flex flex-col items-start gap-3 p-5">
      <h2 className="text-title font-[number:var(--fw-medium)] text-ink">{title}</h2>
      {hint === undefined ? null : <p className="text-body text-ink-2">{hint}</p>}
      {actionLabel === undefined ? null : <Button onClick={onAction}>{actionLabel}</Button>}
    </section>
  )
}

export { EmptyState }
