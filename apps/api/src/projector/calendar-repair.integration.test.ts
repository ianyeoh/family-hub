import { checkDocumentInvariants } from '@family-hub/core'
import { buildCalendarEvent } from '@family-hub/core/testing'
import { describe, expect, it } from 'vitest'
import type { HouseholdWorld } from '../isolation/two-households'
import { seqOf } from '../testing/docs-request'
import { openDocument } from '../testing/document-updates'
import { createProjectorTestbed } from '../testing/projector-testbed'

const { db, seed, project, append, currentDocument } = await createProjectorTestbed()

function memberOf(household: HouseholdWorld): string {
  return household.memberIds.admin ?? ''
}

describe('F185 calendar repair', () => {
  it('writes a compensating update for an end before start', async () => {
    const household = await seed('proj-repair')
    const event = buildCalendarEvent()
    const doc = openDocument('cal', memberOf(household))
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

    const run = await project(household, 'cal', bad)

    const repaired = await currentDocument(household, 'cal')
    expect(checkDocumentInvariants({ after: repaired })).toEqual({ ok: true })
    expect(repaired.readCalendarEvents()[0]).toMatchObject({ endUtc: event.endUtc })
    expect(run.docUpdates).toMatchObject([
      { docId: 'cal', seq: bad + 1, clientId: 'cli_worker', byMemberId: null },
    ])
    expect(run.logs).toMatchObject([{ level: 'warn', code: 'end_before_start', docId: 'cal' }])
  })

  it('repairs a range that two separate updates break together', async () => {
    const household = await seed('proj-two')
    const event = buildCalendarEvent()
    const origin = openDocument('cal', memberOf(household), undefined, 'cli_origin')
    await append(household, 'cal', origin.applyLocalChange({ kind: 'event.create', event }))
    const copyA = openDocument('cal', memberOf(household), origin.encodeState(), 'cli_a')
    const copyB = openDocument('cal', memberOf(household), origin.encodeState(), 'cli_b')
    const moveStart = copyA.applyLocalChange({
      kind: 'event.edit',
      eventId: event.id,
      fields: { startUtc: '2026-01-02T09:30:00.000Z' },
    })
    const moveEnd = copyB.applyLocalChange({
      kind: 'event.edit',
      eventId: event.id,
      fields: { endUtc: '2026-01-02T09:15:00.000Z' },
    })
    const first = await append(household, 'cal', moveStart)
    const second = await append(household, 'cal', moveEnd)

    const afterFirst = await project(household, 'cal', first)
    const afterSecond = await project(household, 'cal', second)

    expect(afterFirst.docUpdates).toEqual([])
    expect(afterSecond.docUpdates).toHaveLength(1)
    expect(checkDocumentInvariants({ after: await currentDocument(household, 'cal') })).toEqual({
      ok: true,
    })
  })

  it('clamps the end when restoring the changed end would still leave the range broken', async () => {
    const household = await seed('proj-clamp')
    const event = buildCalendarEvent()
    const doc = openDocument('cal', memberOf(household))
    await append(household, 'cal', doc.applyLocalChange({ kind: 'event.create', event }))
    await append(
      household,
      'cal',
      doc.applyLocalChange({
        kind: 'event.edit',
        eventId: event.id,
        fields: { startUtc: '2026-01-02T11:00:00.000Z' },
      }),
    )
    const moveEnd = await append(
      household,
      'cal',
      doc.applyLocalChange({
        kind: 'event.edit',
        eventId: event.id,
        fields: { endUtc: '2026-01-02T08:00:00.000Z' },
      }),
    )

    const run = await project(household, 'cal', moveEnd)

    const repaired = await currentDocument(household, 'cal')
    expect(checkDocumentInvariants({ after: repaired })).toEqual({ ok: true })
    expect(repaired.readCalendarEvents()[0]).toMatchObject({
      startUtc: '2026-01-02T11:00:00.000Z',
      endUtc: '2026-01-02T12:00:00.000Z',
    })
    expect(run.docUpdates).toHaveLength(1)
  })

  it('keeps a later valid edit when it arrives before the projector runs', async () => {
    const household = await seed('proj-later')
    const event = buildCalendarEvent()
    const doc = openDocument('cal', memberOf(household))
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
    await append(
      household,
      'cal',
      doc.applyLocalChange({
        kind: 'event.edit',
        eventId: event.id,
        fields: { endUtc: '2026-01-02T12:00:00.000Z' },
      }),
    )

    const run = await project(household, 'cal', bad)

    const current = await currentDocument(household, 'cal')
    expect(current.readCalendarEvents()[0]).toMatchObject({ endUtc: '2026-01-02T12:00:00.000Z' })
    expect(run.docUpdates).toEqual([])
  })

  it('leaves a valid calendar update without a compensating update', async () => {
    const household = await seed('proj-valid')
    const doc = openDocument('cal', memberOf(household))
    const seq = await append(
      household,
      'cal',
      doc.applyLocalChange({ kind: 'event.create', event: buildCalendarEvent() }),
    )

    const run = await project(household, 'cal', seq)

    expect(run.docUpdates).toEqual([])
    expect(await seqOf(db, household.householdId, 'cal')).toBe(seq)
  })
})
