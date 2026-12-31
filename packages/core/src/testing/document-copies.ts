import type { AllDayEvent } from '../domain/calendar-event'
import type { Clock } from '../domain/clock'
import { toMemberId, type MemberId } from '../domain/ids'
import { createSharedDocument } from '../documents/create-shared-document'
import type { SharedDocument } from '../documents/shared-document'
import { buildCalendarEvent } from './build-calendar-event'

export const MEMBER_A = toMemberId('mem_01HZX3K9M2Q7R8S5T6V0W1XY2A')
export const MEMBER_B = toMemberId('mem_01HZX3K9M2Q7R8S5T6V0W1XY2B')
export const LIST_DOC_ID = 'lst_01HZX3K9M2Q7R8S5T6V0W1XY2L'

export function stepClock(): Clock {
  let tick = 0
  const start = Date.parse('2026-02-01T00:00:00.000Z')
  return {
    now: () => {
      tick += 1
      return new Date(start + tick * 1000).toISOString()
    },
  }
}

export function openCopy(
  docId: string,
  clientId: string,
  memberId: MemberId | null = MEMBER_A,
): SharedDocument {
  return createSharedDocument({ docId, clock: stepClock(), actor: { memberId, clientId } })
}

export function deliver(target: SharedDocument, updates: Uint8Array[]): void {
  for (const update of updates) {
    target.applyRemoteUpdate(update)
  }
}

export function buildAllDayEvent(overrides: Partial<AllDayEvent> = {}): AllDayEvent {
  const { startUtc, endUtc, tz, ...rest } = buildCalendarEvent()
  void startUtc
  void endUtc
  void tz
  return { ...rest, allDay: true, startDate: '2026-03-01', endDate: '2026-03-02', ...overrides }
}
