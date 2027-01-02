import { t } from '@family-hub/core'
import { Button } from '@family-hub/ui'
import { LogOut } from 'lucide-react'
import { useNavigate } from 'react-router'
import { useSession } from '../../auth/use-session'
import { AuthCard } from '../../components/auth-card'

export function NoHouseholdScreen({ username }: { username: string }): React.JSX.Element {
  const { signOut } = useSession()
  const navigate = useNavigate()
  return (
    <AuthCard>
      <h1 className="auth-heading">{t('auth.noHouseholdHeading')}</h1>
      <div className="auth-state-text">
        <p className="auth-hint">
          {t('auth.signedInAs')} {username}
        </p>
        <p className="auth-hint">{t('auth.noHouseholdHint')}</p>
      </div>
      <Button
        variant="outline"
        onClick={() => {
          void signOut()
            .catch(() => undefined)
            .then(() => navigate('/signed-out'))
        }}
      >
        <LogOut aria-hidden="true" />
        {t('auth.signOut')}
      </Button>
    </AuthCard>
  )
}
