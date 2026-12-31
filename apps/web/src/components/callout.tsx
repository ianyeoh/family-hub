import { CircleAlert, Clock, Info, Lock, WifiOff } from 'lucide-react'
import type { ReactElement } from 'react'

export type CalloutIcon = 'alert' | 'lock' | 'clock' | 'offline' | 'info'

export type CalloutTone = 'danger' | 'warning' | 'info'

export type CalloutProps = {
  tone: CalloutTone
  icon: CalloutIcon
  title: string
  hint: string
  isAlert: boolean
}

const ICONS: Record<CalloutIcon, typeof Info> = {
  alert: CircleAlert,
  lock: Lock,
  clock: Clock,
  offline: WifiOff,
  info: Info,
}

export function Callout({ tone, icon, title, hint, isAlert }: CalloutProps): ReactElement {
  const Icon = ICONS[icon]
  return (
    <div className="callout" data-tone={tone} role={isAlert ? 'alert' : 'status'}>
      <Icon aria-hidden="true" className="callout-icon" />
      <div className="callout-text">
        <span className="callout-title">{title}</span>
        <span className="callout-hint">{hint}</span>
      </div>
    </div>
  )
}
