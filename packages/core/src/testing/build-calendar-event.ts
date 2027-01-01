import type { TimedEvent } from '../domain/calendar-event'
import { toEventId } from '../domain/event-id'
import { toMemberId } from '../domain/ids'

export function buildCalendarEvent(overrides: Partial<TimedEvent> = {}): TimedEvent {
  return {
    id: toEventId('evt_01HZX3K9M2Q7R8S5T6V0W1XY2A'),
    title: 'Swimming',
    memberId: null,
    location: '',
    notes: '',
    recurrence: null,
    reminders: [],
    source: { kind: 'native' },
    createdBy: toMemberId('mem_01HZX3K9M2Q7R8S5T6V0W1XY2A'),
    createdAt: '2026-01-01T00:00:00.000Z',
    lastChangedBy: null,
    lastChangedAt: '2026-01-01T00:00:00.000Z',
    deleted: false,
    deletedAt: null,
    allDay: false,
    startUtc: '2026-01-02T09:00:00.000Z',
    endUtc: '2026-01-02T10:00:00.000Z',
    tz: 'Australia/Sydney',
    ...overrides,
  }
}
