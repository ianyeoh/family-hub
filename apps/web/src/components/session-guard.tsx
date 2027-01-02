import { lazy, Suspense, useEffect } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router'
import { takeReturnRoute } from '../auth/return-route'
import { useSession } from '../auth/use-session'
import { LoadingScreen } from '../screens/session-error/loading-screen'
import { SessionErrorScreen } from '../screens/session-error/session-error-screen'
import { SignInRoute } from '../screens/sign-in/sign-in-route'

const CreateHouseholdScreen = lazy(async () => ({
  default: (await import('../screens/create-household/create-household-screen'))
    .CreateHouseholdScreen,
}))

const JOIN_PATH = /^\/join\/[^/]+(\/(sign-in|create|profile))?\/?$/

export function SessionGuard(): React.JSX.Element {
  const { state, retry } = useSession()
  const navigate = useNavigate()
  const location = useLocation()
  const isReady = state.status === 'ready'

  useEffect(() => {
    if (!isReady) return
    const route = takeReturnRoute()
    if (route !== null && route !== `${location.pathname}${location.search}${location.hash}`) {
      void navigate(route, { replace: true })
    }
  }, [isReady, location.pathname, location.search, location.hash, navigate])

  if (state.status === 'loading') return <LoadingScreen />
  if (state.status === 'signedOut') return <SignInRoute notice={state.notice} />
  if (state.status === 'error') {
    return <SessionErrorScreen onRetry={() => void retry()} />
  }
  const isInviteStep = JOIN_PATH.test(location.pathname)
  if (state.session.householdId === null && !isInviteStep) {
    return (
      <Suspense fallback={<LoadingScreen />}>
        <CreateHouseholdScreen />
      </Suspense>
    )
  }
  return <Outlet />
}
