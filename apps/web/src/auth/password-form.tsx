import { t } from '@family-hub/core'
import { Button, Spinner } from '@family-hub/ui'
import { LogIn } from 'lucide-react'
import { useState, type ReactElement } from 'react'
import { PasswordField } from '../components/password-field'
import { TextField } from '../components/text-field'

export type PasswordFormProps = {
  username: string
  onUsernameChange: (username: string) => void
  password: string
  onPasswordChange: (password: string) => void
  isOffline: boolean
  isPending: boolean
  onSubmit: () => void
}

type FieldErrors = { username: string | null; password: string | null }

const NO_ERRORS: FieldErrors = { username: null, password: null }

function findErrors(username: string, password: string): FieldErrors {
  return {
    username: username.trim() === '' ? t('auth.enterUsername') : null,
    password: password === '' ? t('auth.enterPassword') : null,
  }
}

export function PasswordForm({
  username,
  onUsernameChange,
  password,
  onPasswordChange,
  isOffline,
  isPending,
  onSubmit,
}: PasswordFormProps): ReactElement {
  const [errors, setErrors] = useState<FieldErrors>(NO_ERRORS)

  function submit(): void {
    if (isPending || isOffline) return
    const found = findErrors(username, password)
    setErrors(found)
    if (found.username === null && found.password === null) onSubmit()
  }

  return (
    <form
      className="auth-form"
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        submit()
      }}
    >
      <TextField
        label={t('auth.username')}
        value={username}
        autoComplete="username"
        error={errors.username}
        onChange={onUsernameChange}
      />
      <PasswordField
        label={t('auth.password')}
        value={password}
        autoComplete="current-password"
        error={errors.password}
        onChange={onPasswordChange}
      />
      <Button type="submit" disabled={isOffline} aria-disabled={isPending ? true : undefined}>
        {isPending ? <Spinner /> : <LogIn aria-hidden="true" />}
        {isPending ? t('auth.signingIn') : t('auth.signIn')}
      </Button>
    </form>
  )
}
