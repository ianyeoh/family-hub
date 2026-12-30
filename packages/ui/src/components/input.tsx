import type { ComponentProps, ReactElement } from 'react'
import { cn } from '../lib/class-names'

function Input({ className, type, ...props }: ComponentProps<'input'>): ReactElement {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        'min-h-target min-w-target w-full rounded-(--radius-s) border-(length:--border-w) border-line-strong bg-surface px-3 text-body text-ink transition-colors duration-(--dur-2) ease-(--ease-out) outline-none placeholder:text-ink-3 focus-visible:outline-(length:--ring-w) focus-visible:outline-offset-(--ring-offset) focus-visible:outline-solid focus-visible:outline-accent disabled:cursor-not-allowed disabled:text-ink-disabled aria-invalid:border-danger',
        className,
      )}
      {...props}
    />
  )
}

export { Input }
