import { Info, TriangleAlert } from 'lucide-react'
import type { ReactElement } from 'react'
import { cn } from '../lib/class-names'

type StaleLevel = 'notice' | 'warning'

type StaleStateProps = { label: string; detail?: string; level: StaleLevel }

const LEVEL_CLASSES: Record<StaleLevel, string> = {
  notice: 'border-info bg-info-soft',
  warning: 'border-warn bg-warn-soft',
}

const ICON_CLASSES: Record<StaleLevel, string> = {
  notice: 'text-info',
  warning: 'text-warn',
}

function StaleIcon({ level }: { level: StaleLevel }): ReactElement {
  const className = cn('mt-0.5 size-(--icon-s) shrink-0', ICON_CLASSES[level])
  if (level === 'warning') {
    return <TriangleAlert aria-hidden="true" data-icon="warning" className={className} />
  }
  return <Info aria-hidden="true" data-icon="info" className={className} />
}

function StaleState({ label, detail, level }: StaleStateProps): ReactElement {
  return (
    <div
      className={cn(
        'flex items-start gap-3 rounded-(--radius-s) border-l-(length:--border-w-accent) px-3 py-3 text-body text-ink',
        LEVEL_CLASSES[level],
      )}
    >
      <StaleIcon level={level} />
      <div className="flex flex-col gap-1">
        <span className="font-[number:var(--fw-medium)]">{label}</span>
        {detail === undefined ? null : <p>{detail}</p>}
      </div>
    </div>
  )
}

export { StaleState }
