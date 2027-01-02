import { t, type HouseholdResponse, type Role } from '@family-hub/core'
import { ErrorState, LoadingState, MemberBadge } from '@family-hub/ui'
import { useCallback, useEffect, useState } from 'react'
import { useApi } from '../../api/api-context'
import { useSession } from '../../auth/use-session'

type HomeState =
  { status: 'loading' } | { status: 'error' } | { status: 'ready'; household: HouseholdResponse }

function roleLabel(role: Role, isYou: boolean): string {
  const label = {
    adult: t('household.roleAdult'),
    child: t('household.roleChild'),
    guest: t('household.roleGuest'),
  }[role]
  return isYou ? t('household.roleYou').replace('{role}', label) : label
}

export function HomeScreen(): React.JSX.Element {
  const api = useApi()
  const { state: session } = useSession()
  const ownMemberId = session.status === 'ready' ? session.session.memberId : null
  const [state, setState] = useState<HomeState>({ status: 'loading' })

  const load = useCallback((): void => {
    setState({ status: 'loading' })
    api.getHousehold().then(
      (household) => {
        setState({ status: 'ready', household })
      },
      () => {
        setState({ status: 'error' })
      },
    )
  }, [api])

  useEffect(load, [load])

  if (state.status === 'loading') return <LoadingState label={t('household.loading')} />
  if (state.status === 'error') {
    return (
      <ErrorState
        title={t('auth.loadErrorTitle')}
        hint={t('auth.loadErrorHint')}
        retryLabel={t('auth.tryAgain')}
        detailsLabel=""
        onRetry={load}
      />
    )
  }
  const { household, members } = state.household
  return (
    <main className="home">
      <h1 className="home-heading">{household.name}</h1>
      <ul className="home-members">
        {members.map(({ member, profile }) => (
          <li key={member.id} className="home-member">
            <MemberBadge displayName={profile.displayName} colour={profile.colour} />
            <span className="home-role">{roleLabel(member.role, member.id === ownMemberId)}</span>
          </li>
        ))}
      </ul>
      <h2 className="home-add">{t('household.addPeople')}</h2>
    </main>
  )
}
