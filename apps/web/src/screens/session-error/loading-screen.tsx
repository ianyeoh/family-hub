import { t } from '@family-hub/core'
import { LoadingState } from '@family-hub/ui'

export function LoadingScreen(): React.JSX.Element {
  return (
    <main className="loading-page">
      <LoadingState label={t('household.loading')} />
    </main>
  )
}
