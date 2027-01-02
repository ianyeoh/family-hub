import { describe, expect, it } from 'vitest'
import { toEventId } from '../domain/event-id'
import { buildCalendarEvent } from '../testing/build-calendar-event'
import { openCopy } from '../testing/document-copies'
import { describeDocumentChanges } from './describe-document-changes'

const EVENTS = 4_000
const TIMEOUT_MS = 60_000
const CPU_SLOWDOWN = 10
const SETUP_TIMEOUT_MS = 120_000
const REPLAY_RUNS = 3

function eventIdAt(index: number): ReturnType<typeof toEventId> {
  return toEventId(`evt_${String(index).padStart(26, '0')}`)
}

function fullCalendar(): {
  author: ReturnType<typeof openCopy>
  before: ReturnType<typeof openCopy>
} {
  const author = openCopy('cal', 'cli_a')
  for (let index = 0; index < EVENTS; index += 1) {
    const event = buildCalendarEvent({ id: eventIdAt(index), title: `Event ${String(index)}` })
    author.applyLocalChange({ kind: 'event.create', event })
  }
  const before = openCopy('cal', 'cli_b')
  before.applyRemoteUpdate(author.encodeState())
  return { author, before }
}

describe('F78 describeDocumentChanges on a full calendar', () => {
  it(
    'replays one update within half the audit timeout at Lambda speed',
    () => {
      const { author, before } = fullCalendar()
      const update = author.applyLocalChange({
        kind: 'event.edit',
        eventId: eventIdAt(EVENTS - 1),
        fields: { title: 'Dentist' },
      })
      const costs: number[] = []

      for (let run = 0; run < REPLAY_RUNS; run += 1) {
        const started = Date.now()
        const changes = describeDocumentChanges({ before, update })
        costs.push(Date.now() - started)
        expect(changes).toHaveLength(1)
      }

      expect(Math.min(...costs) * CPU_SLOWDOWN).toBeLessThan(TIMEOUT_MS / 2)
    },
    SETUP_TIMEOUT_MS,
  )
})
