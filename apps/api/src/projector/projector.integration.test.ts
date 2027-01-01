import { GetCommand } from '@aws-sdk/lib-dynamodb'
import { checkDocumentInvariants, toListItemId, type SharedDocument } from '@family-hub/core'
import { buildCalendarEvent, buildListItem } from '@family-hub/core/testing'
import { listKey, loadDocumentState, readDocumentThrough } from '@family-hub/db'
import { describe, expect, it } from 'vitest'
import { seedHousehold, type HouseholdWorld } from '../isolation/two-households'
import type { DocUpdateMessage } from '../realtime/doc-update-message'
import { createTestDb } from '../testing/create-test-db'
import { postDoc, seqOf } from '../testing/docs-request'
import { openDocument, toBase64 } from '../testing/document-updates'
import { streamEventFor } from '../testing/stream-record'
import { createTestApp } from '../testing/test-app'
import { handleProjectorEvent } from './handle-projector-event'
import type { EntityChangedMessage } from '../realtime/entity-changed-message'
import type { ProjectorLog } from './projector-dependencies'

const db = await createTestDb()
const { app } = createTestApp(db)

interface Run {
  docUpdates: DocUpdateMessage[]
  entityChanges: EntityChangedMessage[]
  logs: ProjectorLog[]
}

async function project(household: HouseholdWorld, docId: string, seq: number): Promise<Run> {
  const run: Run = { docUpdates: [], entityChanges: [], logs: [] }
  await handleProjectorEvent(await streamEventFor(db, household.householdId, docId, seq), {
    db,
    clock: { now: () => '2026-02-01T00:00:00.000Z' },
    writeLog: (entry) => run.logs.push(entry),
    publishDocUpdate: (message) => {
      run.docUpdates.push(message)
      return Promise.resolve()
    },
    publishEntityChanged: (message) => {
      run.entityChanges.push(message)
      return Promise.resolve()
    },
  })
  return run
}

async function append(
  household: HouseholdWorld,
  docId: string,
  update: Uint8Array,
): Promise<number> {
  const token = household.tokens.adult
  const response = await postDoc(app, docId, token, { update: toBase64(update) })
  expect(response.status).toBe(200)
  return await seqOf(db, household.householdId, docId)
}

async function openCount(household: HouseholdWorld): Promise<unknown> {
  const item = await db.client.send(
    new GetCommand({
      TableName: db.tableName,
      Key: listKey(household.householdId, household.listId),
    }),
  )
  return item.Item?.['openItemCount']
}

async function currentDocument(household: HouseholdWorld, docId: string): Promise<SharedDocument> {
  const state = await loadDocumentState(db, household.householdId, { docId })
  return readDocumentThrough({ docId, state, throughSeq: Number.MAX_SAFE_INTEGER })
}

function memberOf(household: HouseholdWorld): string {
  return household.memberIds.adult ?? ''
}

describe('F185 projector', () => {
  it('sets openItemCount after a list update', async () => {
    const household = await seedHousehold(db, 'proj-count')
    const doc = openDocument(household.listId, memberOf(household))
    const milk = buildListItem()
    const bread = buildListItem({ id: toListItemId('itm_01HZX3K9M2Q7R8S5T6V0W1XY2B') })
    const first = await append(
      household,
      household.listId,
      doc.applyLocalChange({ kind: 'item.create', item: milk }),
    )
    const second = await append(
      household,
      household.listId,
      doc.applyLocalChange({ kind: 'item.create', item: bread }),
    )
    const third = await append(
      household,
      household.listId,
      doc.applyLocalChange({
        kind: 'item.edit',
        itemId: buildListItem().id,
        fields: { done: true },
      }),
    )

    await project(household, household.listId, first)
    await project(household, household.listId, second)
    await project(household, household.listId, third)

    expect(await openCount(household)).toBe(1)
  })

  it('publishes entity.changed once when the count changes', async () => {
    const household = await seedHousehold(db, 'proj-publish')
    const doc = openDocument(household.listId, memberOf(household))
    const created = await append(
      household,
      household.listId,
      doc.applyLocalChange({ kind: 'item.create', item: buildListItem() }),
    )
    const renamed = await append(
      household,
      household.listId,
      doc.applyLocalChange({
        kind: 'item.edit',
        itemId: buildListItem().id,
        fields: { title: 'Bread' },
      }),
    )

    const first = await project(household, household.listId, created)
    const second = await project(household, household.listId, renamed)

    expect(first.entityChanges).toEqual([
      {
        householdId: household.householdId,
        entity: 'list',
        id: household.listId,
        change: 'updated',
      },
    ])
    expect(second.entityChanges).toEqual([])
  })

  it('writes a compensating update for an end before start', async () => {
    const household = await seedHousehold(db, 'proj-repair')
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
    const household = await seedHousehold(db, 'proj-two')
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

  it('leaves a valid calendar update without a compensating update', async () => {
    const household = await seedHousehold(db, 'proj-valid')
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

  it('ignores a stream record that is not an update insert', async () => {
    const run: unknown[] = []

    await handleProjectorEvent(
      {
        Records: [
          {
            eventName: 'REMOVE',
            dynamodb: { Keys: { pk: { S: 'HH#x' }, sk: { S: 'UPD#cal#000000000001' } } },
          },
        ],
      },
      {
        db,
        clock: { now: () => '2026-02-01T00:00:00.000Z' },
        writeLog: (entry) => run.push(entry),
        publishDocUpdate: () => Promise.resolve(),
        publishEntityChanged: () => Promise.resolve(),
      },
    )

    expect(run).toEqual([])
  })
})
