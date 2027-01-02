import * as Y from 'yjs'
import type { CalendarEvent } from '../domain/calendar-event'
import type { EventId } from '../domain/event-id'
import type { ListItem } from '../domain/list-item'
import { AppError } from '../errors/app-error'
import { initCalendarLayout } from './calendar-document-layout'
import type { DocumentChange } from './document-change'
import { compareText, type DocumentOps } from './document-ops'
import {
  assertEditable,
  insertEntry,
  liveEntry,
  markDeleted,
  setFields,
  type Stamper,
} from './entry-writer'
import { editFields, eventFields } from './event-fields'
import { readEvent } from './event-reader'
import { readEntries } from './read-entries'

type Events = Y.Map<Y.Map<unknown>>

function createEvent(events: Events, stamp: Stamper, event: CalendarEvent): void {
  if (events.has(event.id)) return
  const entry = insertEntry(events, event.id, eventFields(event))
  for (const child of ['exdates', 'overrides', 'reminders']) {
    entry.set(child, new Y.Map<unknown>())
  }
  stamp(entry)
}

type EventEdit = Extract<DocumentChange, { kind: 'event.edit' }>

function editEvent(events: Events, stamp: Stamper, change: EventEdit): void {
  assertEditable(change.fields)
  const entry = liveEntry(events, change.eventId)
  if (!entry) return
  setFields(entry, editFields(change.fields))
  stamp(entry)
}

function deleteEvent(events: Events, stamp: Stamper, id: EventId): void {
  const entry = liveEntry(events, id)
  if (entry) markDeleted(entry, stamp)
}

function applyEventChange(events: Events, stamp: Stamper, change: DocumentChange): void {
  switch (change.kind) {
    case 'event.create':
      createEvent(events, stamp, change.event)
      return
    case 'event.edit':
      editEvent(events, stamp, change)
      return
    case 'event.delete':
      deleteEvent(events, stamp, change.eventId)
      return
    default:
      throw new AppError('VALIDATION_FAILED', [{ path: 'kind', issue: 'not a calendar change' }])
  }
}

function readEvents(events: Events): CalendarEvent[] {
  return readEntries(events, readEvent).sort((left, right) => compareText(left.id, right.id))
}

export function createCalendarOps(doc: Y.Doc, stamp: Stamper): DocumentOps {
  const { events } = initCalendarLayout(doc)
  return {
    apply: (change): void => {
      applyEventChange(events, stamp, change)
    },
    events: (): CalendarEvent[] => readEvents(events),
    items: (): ListItem[] => [],
  }
}
