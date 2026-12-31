import { t } from '@family-hub/core'
import { Eye, EyeOff } from 'lucide-react'
import { useState, type ReactElement } from 'react'
import { TextField, type TextFieldProps } from './text-field'

export type PasswordFieldProps = Omit<TextFieldProps, 'type' | 'trailing'>

export function PasswordField(props: PasswordFieldProps): ReactElement {
  const [isShown, setIsShown] = useState(false)
  const Icon = isShown ? EyeOff : Eye
  return (
    <TextField
      {...props}
      type={isShown ? 'text' : 'password'}
      trailing={
        <button
          type="button"
          className="field-toggle"
          aria-label={isShown ? t('auth.hidePassword') : t('auth.showPassword')}
          onClick={() => {
            setIsShown((shown) => !shown)
          }}
        >
          <Icon aria-hidden="true" />
        </button>
      }
    />
  )
}
