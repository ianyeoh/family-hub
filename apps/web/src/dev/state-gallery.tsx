import { t } from '@family-hub/core'
import { EmptyState, ErrorState, LoadingState, StaleState } from '@family-hub/ui'

const noop = (): void => undefined

export function StateGallery(): React.JSX.Element {
  return (
    <main className="flex flex-col gap-5 p-4">
      <EmptyState
        title={t('states.emptyTitle')}
        actionLabel={t('states.emptyAction')}
        onAction={noop}
      />
      <LoadingState label={t('states.loading')} />
      <ErrorState
        title={t('states.errorTitle')}
        hint={t('states.errorHint')}
        details={t('states.errorDetails')}
        retryLabel={t('states.retry')}
        detailsLabel={t('states.details')}
        onRetry={noop}
      />
      <StaleState label={t('states.staleNotice')} level="notice" />
      <StaleState label={t('states.staleWarning')} level="warning" />
    </main>
  )
}
