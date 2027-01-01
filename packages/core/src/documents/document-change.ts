import type { AllDayEvent, CalendarEvent, Recurrence, TimedEvent } from '../domain/calendar-event'
import type { EventId, ListItemId } from '../domain/event-id'
import type { ListItem } from '../domain/list-item'

export type EventFieldChanges = Partial<
  Pick<TimedEvent, 'title' | 'memberId' | 'location' | 'notes' | 'startUtc' | 'endUtc' | 'tz'> &
    Pick<AllDayEvent, 'startDate' | 'endDate'> & { allDay: boolean; recurrence: Recurrence | null }
>

export type ItemFieldChanges = Partial<
  Pick<ListItem, 'title' | 'done' | 'doneBy' | 'doneAt' | 'order' | 'notes'>
>

export type DocumentChange =
  | { kind: 'event.create'; event: CalendarEvent }
  | { kind: 'event.edit'; eventId: EventId; fields: EventFieldChanges }
  | { kind: 'event.delete'; eventId: EventId }
  | { kind: 'item.create'; item: ListItem }
  | { kind: 'item.edit'; itemId: ListItemId; fields: ItemFieldChanges }
  | { kind: 'item.delete'; itemId: ListItemId }
