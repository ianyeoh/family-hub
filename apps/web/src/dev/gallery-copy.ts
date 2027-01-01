import { formatLastUpdated } from '@family-hub/ui'

const MINUTE_MS = 60_000
const GALLERY_NOW = new Date('2027-01-01T09:40:00.000Z')
const minutesAgo = (minutes: number): Date => new Date(GALLERY_NOW.getTime() - minutes * MINUTE_MS)

export const galleryCopy = {
  emptyTitle: 'No events today',
  emptyAction: 'Add event',
  loading: 'Loading today',
  errorTitle: 'Could not load today',
  errorHint: 'Check your connection.',
  errorDetails: 'Request failed with status 503',
  retry: 'Try again',
  details: 'Details',
  staleNoticeLabel: formatLastUpdated(minutesAgo(2), GALLERY_NOW),
  staleNoticeDetail: 'Catching up.',
  staleWarningLabel: formatLastUpdated(minutesAgo(29), GALLERY_NOW),
  staleWarningDetail: 'May be out of date. Check your connection.',
} as const
