import { CircleCheck, Info, OctagonX, TriangleAlert } from 'lucide-react'
import type { CSSProperties, ReactElement } from 'react'
import { Toaster as Sonner, type ToasterProps } from 'sonner'
import { Spinner } from './spinner'

type ThemeName = 'system' | 'light' | 'dark'

const TOAST_STYLE: CSSProperties & Record<`--${string}`, string> = {
  '--normal-bg': 'var(--surface-raised)',
  '--normal-text': 'var(--ink)',
  '--normal-border': 'var(--line)',
  '--border-radius': 'var(--radius-s)',
  '--width': 'var(--toast-w)',
  zIndex: 'var(--z-toast)',
  fontFamily: 'var(--font-sans)',
}

function Toaster({
  theme,
  ...props
}: Omit<ToasterProps, 'theme'> & { theme: ThemeName }): ReactElement {
  return (
    <Sonner
      theme={theme}
      className="toaster group"
      icons={{
        success: <CircleCheck className="size-(--icon-s)" />,
        info: <Info className="size-(--icon-s)" />,
        warning: <TriangleAlert className="size-(--icon-s)" />,
        error: <OctagonX className="size-(--icon-s)" />,
        loading: <Spinner className="size-(--icon-s)" />,
      }}
      toastOptions={{ classNames: { title: 'text-body!', description: 'text-body!' } }}
      style={TOAST_STYLE}
      {...props}
    />
  )
}

export { Toaster }
