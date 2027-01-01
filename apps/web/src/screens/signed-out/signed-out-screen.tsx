import { t } from '@family-hub/core'
import { Button } from '@family-hub/ui'
import { CircleCheck, LogIn } from 'lucide-react'
import { useNavigate } from 'react-router'
import { AuthCard } from '../../components/auth-card'

export function SignedOutScreen(): React.JSX.Element {
  const navigate = useNavigate()
  return (
    <AuthCard>
      <CircleCheck aria-hidden="true" className="auth-state-icon" data-tone="ok" />
      <h1 className="auth-heading">{t('auth.signedOutHeading')}</h1>
      <Button
        onClick={() => {
          void navigate('/')
        }}
      >
        <LogIn aria-hidden="true" />
        {t('auth.signInAgain')}
      </Button>
    </AuthCard>
  )
}
