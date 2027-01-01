import { checkDocumentInvariants } from '@family-hub/core'
import { buildCalendarEvent } from '@family-hub/core/testing'
import { appendDocumentUpdate, compactDocument } from '@family-hub/db'
import { describe, expect, it } from 'vitest'
import { openDocument } from '../testing/document-updates'
import { createProjectorTestbed } from '../testing/projector-testbed'

const { db, seed, project, append, currentDocument } = await createProjectorTestbed()
const SNAPSHOT_THRESHOLD_UPDATES = 200

describe('F185 projection after compaction', () => {
  it('clamps the end and publishes no entity change when a snapshot already covers the update', async () => {
    const household = await seed('proj-snapshot')
    const memberId = household.memberIds.adult ?? ''
    const event = buildCalendarEvent()
    const doc = openDocument('cal', memberId)
    await append(household, 'cal', doc.applyLocalChange({ kind: 'event.create', event }))
    const bad = await append(
      household,
      'cal',
      doc.applyLocalChange({
        kind: 'event.edit',
        eventId: event.id,
        fields: { startUtc: '2026-01-02T11:00:00.000Z' },
      }),
    )
    for (let edit = bad; edit < SNAPSHOT_THRESHOLD_UPDATES; edit += 1) {
      await appendDocumentUpdate(db, household.householdId, {
        docId: 'cal',
        update: doc.applyLocalChange({
          kind: 'event.edit',
          eventId: event.id,
          fields: { title: `Swimming ${String(edit)}` },
        }),
        by: null,
        clientId: 'cli_filler',
        at: '2026-02-01T00:00:00.000Z',
        newRanges: [],
      })
    }
    await compactDocument(
      { householdId: household.householdId, docId: 'cal' },
      { ctx: db, clock: { now: () => '2026-02-01T00:00:00.000Z' } },
    )

    const run = await project(household, 'cal', bad)

    const repaired = await currentDocument(household, 'cal')
    expect(checkDocumentInvariants({ after: repaired })).toEqual({ ok: true })
    expect(repaired.readCalendarEvents()[0]).toMatchObject({
      startUtc: '2026-01-02T11:00:00.000Z',
      endUtc: '2026-01-02T12:00:00.000Z',
    })
    expect(run.entityChanges).toEqual([])
  })
})
