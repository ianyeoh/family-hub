import { t, type HouseholdResponse } from '@family-hub/core'
import { ErrorState, LoadingState, MemberBadge } from '@family-hub/ui'
import { useCallback, useEffect, useState } from 'react'
import { useApi } from '../../api/api-context'

type HomeState =
  { status: 'loading' } | { status: 'error' } | { status: 'ready'; household: HouseholdResponse }

export function HomeScreen(): React.JSX.Element {
  const api = useApi()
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
            <span className="home-role">{t('household.roleAdult')}</span>
          </li>
        ))}
      </ul>
      <h2 className="home-add">{t('household.addPeople')}</h2>
    </main>
  )
}
