import type { CalendarEvent } from '../domain/calendar-event'
import type { ListItem } from '../domain/list-item'
import type { DocumentChange } from './document-change'

export interface DocumentOps {
  apply(change: DocumentChange): void
  events(): CalendarEvent[]
  items(): ListItem[]
}

export function compareText(left: string, right: string): number {
  if (left === right) return 0
  return left < right ? -1 : 1
}
