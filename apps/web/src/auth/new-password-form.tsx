import { checkNewPassword, t } from '@family-hub/core'
import { Button, Spinner } from '@family-hub/ui'
import { Check } from 'lucide-react'
import { useState, type ReactElement } from 'react'
import { PasswordField } from '../components/password-field'

export type NewPasswordFormProps = {
  isPending: boolean
  hasPolicyError: boolean
  onSubmit: (password: string) => void
}

type Problem = 'tooShort' | 'mismatch' | null

export function NewPasswordForm({
  isPending,
  hasPolicyError,
  onSubmit,
}: NewPasswordFormProps): ReactElement {
  const [password, setPassword] = useState('')
  const [repeated, setRepeated] = useState('')
  const [problem, setProblem] = useState<Problem>(null)
  const passwordError = problem === 'tooShort' || hasPolicyError ? t('auth.passwordTooShort') : null
  const repeatedError = problem === 'mismatch' ? t('auth.passwordMismatch') : null

  function submit(): void {
    if (isPending) return
    const found = checkNewPassword(password, repeated)
    setProblem(found)
    if (found !== null) return
    const submitted = password
    setPassword('')
    setRepeated('')
    onSubmit(submitted)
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
      <PasswordField
        label={t('auth.newPassword')}
        value={password}
        autoComplete="new-password"
        hint={t('auth.newPasswordHint')}
        error={passwordError}
        onChange={setPassword}
      />
      <PasswordField
        label={t('auth.repeatPassword')}
        value={repeated}
        autoComplete="new-password"
        error={repeatedError}
        onChange={setRepeated}
      />
      <Button type="submit" aria-disabled={isPending ? true : undefined}>
        {isPending ? <Spinner /> : <Check aria-hidden="true" />}
        {t('auth.savePassword')}
      </Button>
    </form>
  )
}
