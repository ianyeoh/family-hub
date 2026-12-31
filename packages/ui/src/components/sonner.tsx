import { CircleCheck, Info, OctagonX, TriangleAlert } from 'lucide-react'
import type { CSSProperties, ReactElement } from 'react'
import { Toaster as Sonner, type ToasterProps } from 'sonner'
import { useOptionalTheme } from '../theme/use-theme'
import { Spinner } from './spinner'

const TOAST_STYLE: CSSProperties & Record<`--${string}`, string> = {
  '--normal-bg': 'var(--ink)',
  '--normal-text': 'var(--bg)',
  '--normal-border': 'var(--ink)',
  '--border-radius': 'var(--radius-s)',
  '--width': 'var(--toast-w)',
  zIndex: 'var(--z-toast)',
  fontFamily: 'var(--font-sans)',
}

const TOAST_CLASS_NAMES = {
  toast: 'shadow-(--shadow-1)',
  title: 'text-body!',
  description: 'text-body!',
  actionButton: 'bg-transparent! text-(--bg)! underline underline-offset-(--space-1)',
}

function Toaster(props: Omit<ToasterProps, 'theme'>): ReactElement {
  const preference = useOptionalTheme()?.preference ?? 'system'

  return (
    <Sonner
      theme={preference}
      className="toaster group"
      icons={{
        success: <CircleCheck className="size-(--icon-s)" />,
        info: <Info className="size-(--icon-s)" />,
        warning: <TriangleAlert className="size-(--icon-s)" />,
        error: <OctagonX className="size-(--icon-s)" />,
        loading: <Spinner className="size-(--icon-s)" />,
      }}
      toastOptions={{ classNames: TOAST_CLASS_NAMES }}
      style={TOAST_STYLE}
      {...props}
    />
  )
}

export { Toaster }
