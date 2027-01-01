import type { EventId } from '../domain/event-id'
import { isEndBeforeStart } from './event-range'
import type { SharedDocument } from './shared-document'

export interface InvariantViolation {
  eventId: EventId
  code: 'end_before_start'
}

export type CheckDocumentInvariantsResult =
  { ok: true } | { ok: false; violations: InvariantViolation[] }

export function checkDocumentInvariants(input: {
  after: SharedDocument
}): CheckDocumentInvariantsResult {
  const violations = input.after
    .readCalendarEvents()
    .filter((event) => !event.deleted && isEndBeforeStart(event))
    .map((event): InvariantViolation => ({ eventId: event.id, code: 'end_before_start' }))
  return violations.length === 0 ? { ok: true } : { ok: false, violations }
}
