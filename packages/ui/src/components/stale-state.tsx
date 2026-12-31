import { Info, TriangleAlert } from 'lucide-react'
import type { ReactElement } from 'react'
import { cn } from '../lib/class-names'

type StaleLevel = 'notice' | 'warning'

const LEVEL_CLASSES: Record<StaleLevel, string> = {
  notice: 'text-ink-2',
  warning: 'bg-warn-soft text-warn',
}

function StaleIcon({ level }: { level: StaleLevel }): ReactElement {
  const className = 'size-(--icon-s) shrink-0'
  if (level === 'warning') {
    return <TriangleAlert aria-hidden="true" data-icon="warning" className={className} />
  }
  return <Info aria-hidden="true" data-icon="info" className={className} />
}

function StaleState({ label, level }: { label: string; level: StaleLevel }): ReactElement {
  return (
    <div
      className={cn(
        'flex items-center gap-2 rounded-(--radius-s) px-3 py-2 text-body',
        LEVEL_CLASSES[level],
      )}
    >
      <StaleIcon level={level} />
      {label}
    </div>
  )
}

export { StaleState }
