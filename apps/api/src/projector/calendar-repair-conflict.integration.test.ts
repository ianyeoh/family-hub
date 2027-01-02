import { buildCalendarEvent } from '@family-hub/core/testing'
import { describe, expect, it } from 'vitest'
import { cancelledWrites } from '../testing/cancelled-writes'
import { openDocument } from '../testing/document-updates'
import { createProjectorTestbed } from '../testing/projector-testbed'
import { streamEventFor } from '../testing/stream-record'
import { handleProjectorEvent } from './handle-projector-event'
import type { ProjectorLog } from './projector-dependencies'

const { db, seed, append } = await createProjectorTestbed()

describe('F185 calendar repair when the append keeps losing', () => {
  it('logs a conflict and leaves the record handled when the repair cannot be stored', async () => {
    const household = await seed('proj-conflict')
    const event = buildCalendarEvent()
    const doc = openDocument('cal', household.memberIds.adult ?? '')
    await append(household, 'cal', doc.applyLocalChange({ kind: 'event.create', event }))
    const bad = await append(
      household,
      'cal',
      doc.applyLocalChange({
        kind: 'event.edit',
        eventId: event.id,
        fields: { endUtc: '2026-01-02T08:00:00.000Z' },
      }),
    )
    const logs: ProjectorLog[] = []
    const record = await streamEventFor(db, household.householdId, 'cal', bad)

    await handleProjectorEvent(record, {
      db: cancelledWrites(db),
      clock: { now: () => '2026-02-01T00:00:00.000Z' },
      writeLog: (entry) => logs.push(entry),
      publishDocUpdate: () => Promise.resolve(),
      publishEntityChanged: () => Promise.resolve(),
    })

    expect(logs).toContainEqual(expect.objectContaining({ level: 'error', code: 'CONFLICT' }))
  })
})
