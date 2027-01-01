import type * as Y from 'yjs'
import { applySchemaSeed } from './schema-version'

export interface CalendarLayout {
  meta: Y.Map<unknown>
  events: Y.Map<Y.Map<unknown>>
}

export function initCalendarLayout(doc: Y.Doc): CalendarLayout {
  applySchemaSeed(doc)
  return { meta: doc.getMap('meta'), events: doc.getMap('events') }
}
