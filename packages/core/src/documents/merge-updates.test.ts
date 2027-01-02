import { describe, expect, it } from 'vitest'
import { buildCalendarEvent } from '../testing/build-calendar-event'
import { toEventId } from '../domain/event-id'
import { MEMBER_A, openCopy } from '../testing/document-copies'
import { mergeUpdates } from './merge-updates'

const SECOND_ID = 'evt_01HZX3K9M2Q7R8S5T6V0W1XY2B'

describe('mergeUpdates', () => {
  it('joins two creates into one update that carries both events', () => {
    const source = openCopy('cal', 'cli_a', MEMBER_A)
    const first = source.applyLocalChange({ kind: 'event.create', event: buildCalendarEvent() })
    const second = source.applyLocalChange({
      kind: 'event.create',
      event: buildCalendarEvent({ id: toEventId(SECOND_ID) }),
    })
    const target = openCopy('cal', 'cli_b', MEMBER_A)

    target.applyRemoteUpdate(mergeUpdates([first, second]))

    expect(target.readCalendarEvents()).toHaveLength(2)
  })
})
