import { t, type SignInProvider } from '@family-hub/core'
import { Button } from '@family-hub/ui'
import { CircleAlert, RefreshCw } from 'lucide-react'
import { useState, type ReactElement } from 'react'
import type { AuthFailureKind } from '../../auth/classify-auth-error'
import { NewPasswordForm } from '../../auth/new-password-form'
import { PasswordForm } from '../../auth/password-form'
import type { SignInResult } from '../../auth/use-session'
import { AuthCard } from '../../components/auth-card'
import { Callout } from '../../components/callout'
import { ProviderButtons } from './provider-buttons'

export type SignInScreenProps = {
  providers: readonly SignInProvider[]
  notice: 'sessionEnded' | null
  isOnline: boolean
  onSignIn: (username: string, password: string) => Promise<SignInResult>
  onNewPassword: (password: string) => Promise<SignInResult>
  onProvider: (provider: SignInProvider) => Promise<void>
}

type Step = 'password' | 'newPassword' | 'failed'

type Banner = 'wrong' | 'locked' | 'tempExpired' | 'offline' | 'sessionEnded' | null

function bannerFor(
  isOnline: boolean,
  failure: AuthFailureKind | null,
  notice: 'sessionEnded' | null,
): Banner {
  if (!isOnline) return 'offline'
  if (failure === 'wrong' || failure === 'locked' || failure === 'tempExpired') return failure
  return notice
}

function SignInFailed({ onRetry }: { onRetry: () => void }): ReactElement {
  return (
    <AuthCard>
      <CircleAlert aria-hidden="true" className="auth-state-icon" data-tone="danger" />
      <div role="alert" className="auth-state-text">
        <h1 className="auth-heading">{t('auth.failedTitle')}</h1>
        <p className="auth-hint">{t('auth.failedHint')}</p>
      </div>
      <Button onClick={onRetry}>
        <RefreshCw aria-hidden="true" />
        {t('auth.tryAgain')}
      </Button>
    </AuthCard>
  )
}

function BannerView({ banner }: { banner: NonNullable<Banner> }): ReactElement {
  if (banner === 'wrong') {
    return (
      <Callout
        tone="danger"
        icon="alert"
        title={t('auth.wrongTitle')}
        hint={t('auth.wrongHint')}
        isAlert
      />
    )
  }
  if (banner === 'locked') {
    return (
      <Callout
        tone="warning"
        icon="lock"
        title={t('auth.lockedTitle')}
        hint={t('auth.lockedHint')}
        isAlert
      />
    )
  }
  if (banner === 'tempExpired') {
    return (
      <Callout
        tone="warning"
        icon="clock"
        title={t('auth.tempExpiredTitle')}
        hint={t('auth.tempExpiredHint')}
        isAlert
      />
    )
  }
  if (banner === 'offline') {
    return (
      <Callout
        tone="warning"
        icon="offline"
        title={t('auth.offlineTitle')}
        hint={t('auth.offlineHint')}
        isAlert={false}
      />
    )
  }
  return (
    <Callout
      tone="info"
      icon="info"
      title={t('auth.sessionEndedTitle')}
      hint={t('auth.sessionEndedHint')}
      isAlert={false}
    />
  )
}

export function SignInScreen({
  providers,
  notice,
  isOnline,
  onSignIn,
  onNewPassword,
  onProvider,
}: SignInScreenProps): ReactElement {
  const [step, setStep] = useState<Step>('password')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [failure, setFailure] = useState<AuthFailureKind | null>(null)
  const [isPending, setIsPending] = useState(false)

  function apply(result: SignInResult): void {
    setIsPending(false)
    if (result.step === 'newPassword') {
      setStep('newPassword')
      setFailure(null)
      return
    }
    if (result.step === 'session') return
    setFailure(result.failure)
    if (result.failure === 'wrong' || result.failure === 'invalidPassword') setPassword('')
    const isInline = ['wrong', 'locked', 'tempExpired', 'invalidPassword'].includes(result.failure)
    if (!isInline) setStep('failed')
  }

  function run(work: () => Promise<SignInResult>): void {
    setIsPending(true)
    void work().then(apply, () => {
      apply({ step: 'failed', failure: 'failed' })
    })
  }

  if (step === 'failed') {
    return (
      <SignInFailed
        onRetry={() => {
          setFailure(null)
          setStep('password')
        }}
      />
    )
  }

  if (step === 'newPassword') {
    return (
      <AuthCard>
        <h1 className="auth-heading">{t('auth.newPasswordHeading')}</h1>
        <NewPasswordForm
          isPending={isPending}
          hasPolicyError={failure === 'invalidPassword'}
          onSubmit={(next) => {
            run(() => onNewPassword(next))
          }}
        />
      </AuthCard>
    )
  }

  const banner = bannerFor(isOnline, failure, notice)

  return (
    <AuthCard>
      <h1 className="auth-heading">{t('auth.signInHeading')}</h1>
      {banner === null ? null : <BannerView banner={banner} />}
      <PasswordForm
        username={username}
        onUsernameChange={setUsername}
        password={password}
        onPasswordChange={setPassword}
        isOffline={!isOnline}
        isPending={isPending}
        onSubmit={() => {
          run(() => onSignIn(username.trim(), password))
        }}
      />
      <ProviderButtons
        providers={providers}
        isOffline={!isOnline}
        onProvider={(provider) => {
          run(() => onProvider(provider).then(() => ({ step: 'session' })))
        }}
      />
    </AuthCard>
  )
}
