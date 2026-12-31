import type { CalendarEvent } from '../domain/calendar-event'
import type { ListItem } from '../domain/list-item'
import type { DocumentChange } from './document-change'

export interface SharedDocument {
  readonly docId: string
  applyLocalChange(change: DocumentChange): Uint8Array
  applyRemoteUpdate(update: Uint8Array): void
  encodeState(): Uint8Array
  readCalendarEvents(): CalendarEvent[]
  readListItems(): ListItem[]
}
