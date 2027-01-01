import { CircleAlert } from 'lucide-react'
import type { ReactElement } from 'react'
import { Button } from './button'

export type ErrorStateProps = {
  title: string
  hint: string
  details?: string
  retryLabel: string
  detailsLabel: string
  onRetry: () => void
}

function ErrorState({
  title,
  hint,
  details,
  retryLabel,
  detailsLabel,
  onRetry,
}: ErrorStateProps): ReactElement {
  return (
    <div role="alert" className="flex gap-3 p-5">
      <span
        aria-hidden="true"
        className="w-(--border-w-accent) shrink-0 self-stretch rounded-(--radius-pill) bg-danger"
      />
      <div className="flex flex-col items-start gap-3">
        <CircleAlert aria-hidden="true" className="size-(--icon-m) text-danger" />
        <h2 className="text-title font-[number:var(--fw-medium)] text-ink">{title}</h2>
        <p className="text-body text-ink-2">{hint}</p>
        {details === undefined ? null : (
          <details className="text-body text-ink-2">
            <summary className="min-h-target cursor-pointer py-2">{detailsLabel}</summary>
            <p className="rounded-(--radius-s) bg-surface-sunk p-3 text-meta text-ink-2">
              {details}
            </p>
          </details>
        )}
        <Button onClick={onRetry}>{retryLabel}</Button>
      </div>
    </div>
  )
}

export { ErrorState }
