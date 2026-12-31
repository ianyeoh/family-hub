import { EmptyState, ErrorState, LoadingState, StaleState } from '@family-hub/ui'
import { galleryCopy } from './gallery-copy'

const noop = (): void => undefined

export function StateGallery(): React.JSX.Element {
  return (
    <main className="flex flex-col gap-5 p-4">
      <EmptyState
        title={galleryCopy.emptyTitle}
        actionLabel={galleryCopy.emptyAction}
        onAction={noop}
      />
      <LoadingState label={galleryCopy.loading} />
      <ErrorState
        title={galleryCopy.errorTitle}
        hint={galleryCopy.errorHint}
        details={galleryCopy.errorDetails}
        retryLabel={galleryCopy.retry}
        detailsLabel={galleryCopy.details}
        onRetry={noop}
      />
      <StaleState
        label={galleryCopy.staleNoticeLabel}
        detail={galleryCopy.staleNoticeDetail}
        level="notice"
      />
      <StaleState
        label={galleryCopy.staleWarningLabel}
        detail={galleryCopy.staleWarningDetail}
        level="warning"
      />
    </main>
  )
}
