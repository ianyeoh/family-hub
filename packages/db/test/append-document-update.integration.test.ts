import { GetCommand, QueryCommand } from '@aws-sdk/lib-dynamodb'
import { describe, expect, it } from 'vitest'
import { AppError } from '@family-hub/core'
import {
  appendDocumentUpdate,
  documentKey,
  getDocumentMeta,
  householdPartition,
  loadDocumentState,
  lookupOriginRanges,
  originRangeKey,
  updateKey,
  type DbContext,
} from '../src/index'
import { appendInput, BY, CLIENT, NOW, putList, range } from './document-fixtures'
import { createTestTable } from './create-test-table'
import { newHouseholdId, newListId } from './test-ids'

const ctx = await createTestTable()

async function itemsWithPrefix(householdId: string, prefix: string): Promise<unknown[]> {
  const result = await ctx.client.send(
    new QueryCommand({
      TableName: ctx.tableName,
      KeyConditionExpression: 'pk = :pk AND begins_with(sk, :prefix)',
      ExpressionAttributeValues: { ':pk': householdPartition(householdId), ':prefix': prefix },
    }),
  )
  return result.Items ?? []
}

function staleReads(real: DbContext): DbContext {
  const send: DbContext['client']['send'] = (command, options) =>
    command instanceof GetCommand
      ? Promise.resolve({ $metadata: {} })
      : real.client.send(command, options)
  return { ...real, client: Object.assign(Object.create(real.client), { send }) }
}

describe('appendDocumentUpdate', () => {
  it('numbers updates 1, 2, 3 in order', async () => {
    const householdId = newHouseholdId()

    const seqs = [
      await appendDocumentUpdate(ctx, householdId, appendInput('cal')),
      await appendDocumentUpdate(ctx, householdId, appendInput('cal')),
      await appendDocumentUpdate(ctx, householdId, appendInput('cal')),
    ]

    expect(seqs).toEqual([1, 2, 3])
    expect((await getDocumentMeta(ctx, householdId, 'cal'))?.seq).toBe(3)
  })

  it('gives two parallel appends different seq numbers', async () => {
    const householdId = newHouseholdId()

    const seqs = await Promise.all([
      appendDocumentUpdate(ctx, householdId, appendInput('cal')),
      appendDocumentUpdate(ctx, householdId, appendInput('cal')),
    ])

    expect([...seqs].sort()).toEqual([1, 2])
    expect(await itemsWithPrefix(householdId, 'UPD#cal#')).toHaveLength(2)
  })

  it('stores nothing when the condition fails after 3 retries', async () => {
    const householdId = newHouseholdId()
    await appendDocumentUpdate(ctx, householdId, appendInput('cal'))
    const before = await itemsWithPrefix(householdId, 'YR#')

    const failure = await appendDocumentUpdate(
      staleReads(ctx),
      householdId,
      appendInput('cal', [range(5, 0, 2)]),
    ).catch((error: unknown) => error)

    expect(failure).toBeInstanceOf(AppError)
    expect(failure).toMatchObject({ code: 'CONFLICT' })
    expect(await itemsWithPrefix(householdId, 'UPD#cal#')).toHaveLength(1)
    expect(await itemsWithPrefix(householdId, 'YR#')).toEqual(before)
    expect((await getDocumentMeta(ctx, householdId, 'cal'))?.seq).toBe(1)
  })

  it('stores the update, the seq and the index ranges together', async () => {
    const householdId = newHouseholdId()

    await appendDocumentUpdate(ctx, householdId, appendInput('cal', [range(7, 10, 3)]))

    const stored = await ctx.client.send(
      new GetCommand({ TableName: ctx.tableName, Key: updateKey(householdId, 'cal', 1) }),
    )
    expect(stored.Item).toMatchObject({ by: BY, clientId: CLIENT, at: NOW })
    expect(stored.Item?.['update']).toEqual(Uint8Array.of(1, 2, 3))
    expect(await itemsWithPrefix(householdId, 'YR#cal#')).toHaveLength(1)
    expect(
      await lookupOriginRanges(ctx, householdId, { docId: 'cal' }, [{ client: 7, clock: 11 }]),
    ).toEqual([range(7, 10, 3)])
  })

  it('refuses an update with more new ranges than one transaction holds', async () => {
    const householdId = newHouseholdId()
    const ranges = Array.from({ length: 99 }, (_, index) => range(index + 1, 0, 1))

    const failure = await appendDocumentUpdate(ctx, householdId, appendInput('cal', ranges)).catch(
      (error: unknown) => error,
    )

    expect(failure).toMatchObject({ code: 'DOCUMENT_TOO_LARGE' })
    expect(await itemsWithPrefix(householdId, 'UPD#')).toEqual([])
  })

  it('accepts 98 new ranges in one transaction', async () => {
    const householdId = newHouseholdId()
    const ranges = Array.from({ length: 98 }, (_, index) => range(index + 1, 0, 1))

    expect(await appendDocumentUpdate(ctx, householdId, appendInput('cal', ranges))).toBe(1)
  })

  it('creates the document meta on the first update of a list that exists', async () => {
    const householdId = newHouseholdId()
    const listId = newListId()
    await putList(ctx, householdId, listId)

    const seq = await appendDocumentUpdate(ctx, householdId, appendInput(listId))

    expect(seq).toBe(1)
    const meta = await ctx.client.send(
      new GetCommand({ TableName: ctx.tableName, Key: documentKey(householdId, listId) }),
    )
    expect(meta.Item).toMatchObject({ seq: 1, snapshotSeq: 0, schemaVersion: 1, updatedAt: NOW })
  })

  it('stores nothing for a list that has no LIST item in the household', async () => {
    const householdId = newHouseholdId()
    const listId = newListId()
    await putList(ctx, newHouseholdId(), listId)

    const failure = await appendDocumentUpdate(ctx, householdId, appendInput(listId)).catch(
      (error: unknown) => error,
    )

    expect(failure).toMatchObject({ code: 'NOT_FOUND' })
    expect(await itemsWithPrefix(householdId, 'DOC#')).toEqual([])
    expect(await itemsWithPrefix(householdId, 'UPD#')).toEqual([])
  })
})

describe('lookupOriginRanges', () => {
  it('finds the range that starts at or below each clock', async () => {
    const householdId = newHouseholdId()
    await appendDocumentUpdate(
      ctx,
      householdId,
      appendInput('cal', [range(1, 0, 4), range(1, 10, 2), range(2, 0, 1)]),
    )

    const found = await lookupOriginRanges(ctx, householdId, { docId: 'cal' }, [
      { client: 1, clock: 3 },
      { client: 1, clock: 11 },
      { client: 2, clock: 0 },
    ])

    expect(found).toEqual([range(1, 0, 4), range(1, 10, 2), range(2, 0, 1)])
  })

  it('returns null for a client with no range or a clock below every range', async () => {
    const householdId = newHouseholdId()
    await appendDocumentUpdate(ctx, householdId, appendInput('cal', [range(1, 5, 2)]))

    const found = await lookupOriginRanges(ctx, householdId, { docId: 'cal' }, [
      { client: 1, clock: 2 },
      { client: 9, clock: 0 },
    ])

    expect(found).toEqual([null, null])
  })

  it('does not find a range of another household or another document', async () => {
    const householdId = newHouseholdId()
    const other = newHouseholdId()
    await appendDocumentUpdate(ctx, other, appendInput('cal', [range(1, 0, 2)]))
    await appendDocumentUpdate(ctx, householdId, appendInput('cal', [range(3, 0, 2)]))

    const found = await lookupOriginRanges(ctx, householdId, { docId: 'cal' }, [
      { client: 1, clock: 0 },
    ])
    const sameKey = originRangeKey(other, 'cal', 1, 0)

    expect(found).toEqual([null])
    expect(sameKey.pk).not.toBe(originRangeKey(householdId, 'cal', 1, 0).pk)
  })

  it('returns an empty list for no ids', async () => {
    expect(await lookupOriginRanges(ctx, newHouseholdId(), { docId: 'cal' }, [])).toEqual([])
  })
})

describe('loadDocumentState', () => {
  it('returns seq 0, an empty snapshot and no updates for a document with no update', async () => {
    expect(await loadDocumentState(ctx, newHouseholdId(), { docId: 'cal' })).toEqual({
      seq: 0,
      snapshotSeq: 0,
      snapshot: new Uint8Array(0),
      updates: [],
    })
  })

  it('returns the updates after snapshotSeq in order', async () => {
    const householdId = newHouseholdId()
    for (let index = 0; index < 3; index += 1) {
      await appendDocumentUpdate(ctx, householdId, appendInput('cal'))
    }

    const state = await loadDocumentState(ctx, householdId, { docId: 'cal' })

    expect(state.seq).toBe(3)
    expect(state.updates.map((entry) => entry.seq)).toEqual([1, 2, 3])
    expect(state.updates[0]?.update).toEqual(Uint8Array.of(1, 2, 3))
  })
})
