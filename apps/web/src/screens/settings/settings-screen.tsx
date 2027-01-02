import { t } from '@family-hub/core'
import { Button } from '@family-hub/ui'
import { LogOut } from 'lucide-react'
import { useNavigate } from 'react-router'
import { useSession } from '../../auth/use-session'
import { ChangePasswordForm } from './change-password-form'

export function SettingsScreen(): React.JSX.Element {
  const { signOut } = useSession()
  const navigate = useNavigate()
  return (
    <main className="settings-page">
      <h1 className="settings-heading">{t('auth.settingsHeading')}</h1>
      <section aria-labelledby="change-password-heading" className="settings-section">
        <h2 id="change-password-heading" className="settings-subheading">
          {t('auth.changePasswordHeading')}
        </h2>
        <ChangePasswordForm />
      </section>
      <section className="settings-section">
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
      </section>
    </main>
  )
}
