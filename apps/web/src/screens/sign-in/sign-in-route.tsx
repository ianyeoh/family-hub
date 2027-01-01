import { useEffect } from 'react'
import { useLocation } from 'react-router'
import { providerEntry } from '../../auth/sign-in-providers'
import { rememberReturnRoute } from '../../auth/return-route'
import { useOnline } from '../../auth/use-online'
import { useSession } from '../../auth/use-session'
import { useWebConfig } from '../../config/web-config-context'
import { SignInScreen } from './sign-in-screen'

export function SignInRoute({ notice }: { notice: 'sessionEnded' | null }): React.JSX.Element {
  const { signIn, setNewPassword } = useSession()
  const { signInProviders } = useWebConfig()
  const isOnline = useOnline()
  const location = useLocation()
  const route = `${location.pathname}${location.search}${location.hash}`

  useEffect(() => {
    rememberReturnRoute(route)
  }, [route])

  return (
    <SignInScreen
      providers={signInProviders}
      notice={notice}
      isOnline={isOnline}
      onSignIn={signIn}
      onNewPassword={setNewPassword}
      onProvider={(provider) => providerEntry(provider).signIn()}
    />
  )
}
