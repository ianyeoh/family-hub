import { checkNewPassword, t } from '@family-hub/core'
import { Button, Spinner } from '@family-hub/ui'
import { Check } from 'lucide-react'
import { useState, type ReactElement } from 'react'
import { toAuthFailure } from '../../auth/auth-failure'
import { useSession } from '../../auth/use-session'
import { PasswordField } from '../../components/password-field'

type Outcome = 'changed' | 'currentWrong' | 'tooShort' | 'mismatch' | 'failed' | null

const OUTCOME_FROM_KIND: Record<string, Outcome> = {
  wrong: 'currentWrong',
  invalidPassword: 'tooShort',
}

export function ChangePasswordForm(): ReactElement {
  const { changePassword } = useSession()
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [repeated, setRepeated] = useState('')
  const [outcome, setOutcome] = useState<Outcome>(null)
  const [isPending, setIsPending] = useState(false)

  async function submit(): Promise<void> {
    if (isPending) return
    const problem = checkNewPassword(next, repeated)
    if (problem !== null) {
      setOutcome(problem)
      return
    }
    setIsPending(true)
    try {
      await changePassword(current, next)
      setOutcome('changed')
      setCurrent('')
      setNext('')
      setRepeated('')
    } catch (error) {
      setOutcome(OUTCOME_FROM_KIND[toAuthFailure(error).kind] ?? 'failed')
    } finally {
      setIsPending(false)
    }
  }

  return (
    <form
      className="auth-form"
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        void submit()
      }}
    >
      <PasswordField
        label={t('auth.currentPassword')}
        value={current}
        autoComplete="current-password"
        error={outcome === 'currentWrong' ? t('auth.currentPasswordWrong') : null}
        onChange={setCurrent}
      />
      <PasswordField
        label={t('auth.newPassword')}
        value={next}
        autoComplete="new-password"
        hint={t('auth.newPasswordHint')}
        error={outcome === 'tooShort' ? t('auth.passwordTooShort') : null}
        onChange={setNext}
      />
      <PasswordField
        label={t('auth.repeatPassword')}
        value={repeated}
        autoComplete="new-password"
        error={outcome === 'mismatch' ? t('auth.passwordMismatch') : null}
        onChange={setRepeated}
      />
      {outcome === 'changed' ? (
        <p role="status" className="form-status">
          {t('auth.passwordChanged')}
        </p>
      ) : null}
      {outcome === 'failed' ? (
        <p role="alert" className="form-status">
          {t('auth.changePasswordFailed')}
        </p>
      ) : null}
      <Button type="submit" aria-disabled={isPending ? true : undefined}>
        {isPending ? <Spinner /> : <Check aria-hidden="true" />}
        {t('auth.changePassword')}
      </Button>
    </form>
  )
}
