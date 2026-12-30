import { Loader2 } from 'lucide-react'
import type { ReactElement } from 'react'
import { cn } from '../lib/class-names'

function Spinner({ className }: { className?: string }): ReactElement {
  return (
    <Loader2
      aria-hidden="true"
      data-slot="spinner"
      className={cn('size-(--icon-m) motion-safe:animate-spin', className)}
    />
  )
}

export { Spinner }
