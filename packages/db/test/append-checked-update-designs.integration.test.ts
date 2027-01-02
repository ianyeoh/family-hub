import { QueryCommand } from '@aws-sdk/lib-dynamodb'
import {
  createIdGenerator,
  createSharedDocument,
  toEventId,
  toMemberId,
  type DocumentPrincipal,
} from '@family-hub/core'
import { buildCalendarEvent } from '@family-hub/core/testing'
import { describe, expect, it } from 'vitest'
import {
  appendCheckedUpdate,
  householdPartition,
  loadDocumentState,
  type CheckedAppendInput,
} from '../src/index'
import { BY, CLIENT, NOW } from './document-fixtures'
import { createTestTable } from './create-test-table'
import { newHouseholdId } from './test-ids'

const RACERS = 10
const ctx = await createTestTable()
const ids = createIdGenerator({ now: () => NOW }, Math.random)
const principal: DocumentPrincipal = {
  permissions: ['event:create', 'event:delete:own'],
  memberId: toMemberId(BY),
  kind: 'member',
}

function newDocument(): ReturnType<typeof createSharedDocument> {
  return createSharedDocument({
    docId: 'cal',
    clock: { now: () => NOW },
    actor: { memberId: toMemberId(BY), clientId: ids.newId('cli') },
  })
}

function createUpdate(eventId: string): Uint8Array {
  const event = buildCalendarEvent({ id: toEventId(eventId) })
  return newDocument().applyLocalChange({ kind: 'event.create', event })
}

function input(update: Uint8Array, existence: 'load' | 'marker'): CheckedAppendInput {
  return { docId: 'cal', update, principal, by: BY, clientId: CLIENT, at: NOW, existence }
}

async function markerIds(householdId: string): Promise<string[]> {
  const result = await ctx.client.send(
    new QueryCommand({
      TableName: ctx.tableName,
      KeyConditionExpression: 'pk = :pk AND begins_with(sk, :prefix)',
      ExpressionAttributeValues: {
        ':pk': householdPartition(householdId),
        ':prefix': 'ENT#cal#',
      },
    }),
  )
  return (result.Items ?? []).map((item) => String(item['sk']))
}

describe.each(['load', 'marker'] as const)('F11 create existence check by %s', (existence) => {
  it('stores every racing create of a different id', async () => {
    const householdId = newHouseholdId()

    const results = await Promise.all(
      Array.from({ length: RACERS }, () =>
        appendCheckedUpdate(ctx, householdId, input(createUpdate(ids.newId('evt')), existence)),
      ),
    )

    expect(results.every((result) => result.ok)).toBe(true)
    expect((await loadDocumentState(ctx, householdId, { docId: 'cal' })).seq).toBe(RACERS)
  })

  it('lets exactly one of several racing creates of one id through', async () => {
    const householdId = newHouseholdId()
    const eventId = ids.newId('evt')

    const results = await Promise.all(
      Array.from({ length: RACERS }, () =>
        appendCheckedUpdate(ctx, householdId, input(createUpdate(eventId), existence)),
      ),
    )

    expect(results.filter((result) => result.ok)).toHaveLength(1)
    expect(results.filter((result) => !result.ok)).toEqual(
      Array.from({ length: RACERS - 1 }, () => ({ ok: false, reason: 'not_permitted' })),
    )
    expect((await loadDocumentState(ctx, householdId, { docId: 'cal' })).seq).toBe(1)
  })

  it('refuses a create over the id of a deleted event', async () => {
    const householdId = newHouseholdId()
    const eventId = ids.newId('evt')
    const document = newDocument()
    const created = document.applyLocalChange({
      kind: 'event.create',
      event: buildCalendarEvent({ id: toEventId(eventId) }),
    })
    await appendCheckedUpdate(ctx, householdId, input(created, existence))
    const removal = document.applyLocalChange({ kind: 'event.delete', eventId: toEventId(eventId) })
    expect((await appendCheckedUpdate(ctx, householdId, input(removal, existence))).ok).toBe(true)

    const result = await appendCheckedUpdate(
      ctx,
      householdId,
      input(createUpdate(eventId), existence),
    )

    expect(result).toEqual({ ok: false, reason: 'not_permitted' })
  })
})

describe('F11 create existence check by marker', () => {
  it('writes one marker per created id in the same transaction as the update', async () => {
    const householdId = newHouseholdId()
    const eventId = ids.newId('evt')

    await appendCheckedUpdate(ctx, householdId, input(createUpdate(eventId), 'marker'))

    expect(await markerIds(householdId)).toEqual([`ENT#cal#${eventId}`])
  })

  it('writes no marker when the existence check loads the document', async () => {
    const householdId = newHouseholdId()

    await appendCheckedUpdate(ctx, householdId, input(createUpdate(ids.newId('evt')), 'load'))

    expect(await markerIds(householdId)).toEqual([])
  })

  it('stores no update when the marker of the id is taken', async () => {
    const householdId = newHouseholdId()
    const eventId = ids.newId('evt')
    await appendCheckedUpdate(ctx, householdId, input(createUpdate(eventId), 'marker'))

    await appendCheckedUpdate(ctx, householdId, input(createUpdate(eventId), 'marker'))

    expect((await loadDocumentState(ctx, householdId, { docId: 'cal' })).seq).toBe(1)
  })
})
