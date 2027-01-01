import type { ComponentProps, ReactElement } from 'react'
import { cn } from '../lib/class-names'

type FormFooterLayout = 'form' | 'sign-in'

const LAYOUT_CLASSES: Record<FormFooterLayout, string> = {
  form: 'flex-col-reverse *:w-full sm:flex-row sm:justify-end sm:*:w-auto',
  'sign-in': 'flex-col *:w-full',
}

type FormFooterProps = ComponentProps<'div'> & { layout?: FormFooterLayout }

function FormFooter({ className, layout = 'form', ...props }: FormFooterProps): ReactElement {
  return (
    <div
      data-slot="form-footer"
      className={cn('flex gap-2', LAYOUT_CLASSES[layout], className)}
      {...props}
    />
  )
}

export { FormFooter }
