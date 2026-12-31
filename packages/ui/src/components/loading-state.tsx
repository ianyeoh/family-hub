import type { ReactElement } from 'react'
import { Spinner } from './spinner'

function LoadingState({ label }: { label: string }): ReactElement {
  return (
    <div role="status" className="flex items-center justify-center gap-3 p-5 text-body text-ink-2">
      <Spinner />
      {label}
    </div>
  )
}

export { LoadingState }
