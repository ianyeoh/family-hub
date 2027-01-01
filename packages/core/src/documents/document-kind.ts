import { AppError } from '../errors/app-error'

export type DocumentKind = 'calendar' | 'list'

export const CALENDAR_DOC_ID = 'cal'
export const LIST_DOC_PREFIX = 'lst_'

export function documentKindOf(docId: string): DocumentKind {
  if (docId === CALENDAR_DOC_ID) return 'calendar'
  if (docId.startsWith(LIST_DOC_PREFIX)) return 'list'
  throw new AppError('VALIDATION_FAILED', [{ path: 'docId', issue: 'expected cal or lst_<id>' }])
}
