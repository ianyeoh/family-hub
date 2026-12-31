import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'
import type { ComponentProps, ReactElement } from 'react'
import { cn } from '../lib/class-names'

const buttonVariants = cva(
  'inline-flex min-h-target min-w-target shrink-0 items-center justify-center gap-2 rounded-(--radius-s) text-body font-[number:var(--fw-medium)] whitespace-nowrap transition-colors duration-(--dur-2) ease-(--ease-out) outline-none focus-visible:outline-(length:--ring-w) focus-visible:outline-offset-(--ring-offset) focus-visible:outline-solid focus-visible:outline-accent disabled:cursor-not-allowed disabled:bg-surface-sunk disabled:text-ink-disabled [&_svg]:pointer-events-none [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default: 'bg-accent px-4 text-on-accent hover:bg-accent-hover active:bg-accent-press',
        secondary: 'bg-accent-soft px-4 text-accent-ink hover:bg-surface-sunk',
        outline:
          'border-(length:--border-w) border-line-strong bg-surface px-4 text-ink hover:bg-surface-sunk',
        ghost: 'px-4 text-ink hover:bg-surface-sunk',
        destructive: 'bg-danger-fill px-4 text-on-danger hover:bg-danger',
      },
    },
    defaultVariants: { variant: 'default' },
  },
)

type ButtonProps = ComponentProps<'button'> &
  VariantProps<typeof buttonVariants> & { asChild?: boolean }

function Button({ className, variant, asChild = false, ...props }: ButtonProps): ReactElement {
  const Component = asChild ? Slot : 'button'

  return (
    <Component
      data-slot="button"
      className={cn(buttonVariants({ variant }), className)}
      {...props}
    />
  )
}

export { Button, buttonVariants }
