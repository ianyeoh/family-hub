import type { ComponentProps, ReactElement } from 'react'
import { cn } from '../lib/class-names'

function Input({ className, type, ...props }: ComponentProps<'input'>): ReactElement {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        'min-h-target min-w-target w-full rounded-(--radius-s) border-(length:--border-w) border-line-strong bg-surface px-3 text-body text-ink transition-colors duration-(--dur-2) ease-(--ease-out) outline-none placeholder:text-ink-3 focus-visible:outline-(length:--ring-w) focus-visible:outline-offset-(--ring-offset) focus-visible:outline-solid focus-visible:outline-accent hover:border-ink-2 focus-visible:border-accent disabled:cursor-not-allowed disabled:border-line disabled:bg-surface-sunk disabled:text-ink-disabled aria-invalid:border-danger aria-invalid:shadow-[inset_var(--space-1)_0_0_var(--danger)]',
        className,
      )}
      {...props}
    />
  )
}

export { Input }
