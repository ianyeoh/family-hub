import { t } from '@family-hub/core'
import { Button } from '@family-hub/ui'
import { CloudAlert, RefreshCw } from 'lucide-react'
import { AuthCard } from '../../components/auth-card'

export function SessionErrorScreen({ onRetry }: { onRetry: () => void }): React.JSX.Element {
  return (
    <AuthCard>
      <CloudAlert aria-hidden="true" className="auth-state-icon" data-tone="warning" />
      <div role="alert" className="auth-state-text">
        <h1 className="auth-heading">{t('auth.loadErrorTitle')}</h1>
        <p className="auth-hint">{t('auth.loadErrorHint')}</p>
      </div>
      <Button onClick={onRetry}>
        <RefreshCw aria-hidden="true" />
        {t('auth.tryAgain')}
      </Button>
    </AuthCard>
  )
}
