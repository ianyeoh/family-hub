import { GetCommand, QueryCommand } from '@aws-sdk/lib-dynamodb'
import { toEventId, toMemberId, type OriginRange } from '@family-hub/core'
import { describe, expect, it } from 'vitest'
import {
  appendDocumentUpdate,
  getDocumentMeta,
  householdPartition,
  listExists,
  originRangeKey,
} from '../src/index'
import { appendInput, putList, range } from './document-fixtures'
import { createTestTable } from './create-test-table'
import { newHouseholdId, newListId } from './test-ids'

const ctx = await createTestTable()
const ADULT = toMemberId('mem_01HZX3K9M2Q7R8S5T6V0W1XY2A')
const CHILD = toMemberId('mem_01HZX3K9M2Q7R8S5T6V0W1XY2B')
const CHILD_EVENT = toEventId('evt_01HZX3K9M2Q7R8S5T6V0W1XY2B')

function owned(client: number, clock: number, length: number): OriginRange {
  return { ...range(client, clock, length), owner: ADULT }
}

function taken(client: number, clock: number, length: number): OriginRange {
  return { ...range(client, clock, length), eventId: CHILD_EVENT, owner: CHILD }
}

async function storedRange(householdId: string, client: number, clock: number): Promise<unknown> {
  const result = await ctx.client.send(
    new GetCommand({
      TableName: ctx.tableName,
      Key: originRangeKey(householdId, 'cal', client, clock),
    }),
  )
  return result.Item
}

async function updateCount(householdId: string): Promise<number> {
  const result = await ctx.client.send(
    new QueryCommand({
      TableName: ctx.tableName,
      KeyConditionExpression: 'pk = :pk AND begins_with(sk, :prefix)',
      ExpressionAttributeValues: { ':pk': householdPartition(householdId), ':prefix': 'UPD#cal#' },
    }),
  )
  return result.Items?.length ?? 0
}

async function failureOf(promise: Promise<unknown>): Promise<unknown> {
  return await promise.catch((error: unknown) => error)
}

describe('appendDocumentUpdate range guard', () => {
  it('rejects a range that starts where another member range starts and stores nothing', async () => {
    const householdId = newHouseholdId()
    await appendDocumentUpdate(ctx, householdId, appendInput('cal', [owned(7, 0, 3)]))
    const before = await storedRange(householdId, 7, 0)

    const failure = await failureOf(
      appendDocumentUpdate(ctx, householdId, appendInput('cal', [taken(7, 0, 3)])),
    )

    expect(failure).toMatchObject({ code: 'DOCUMENT_UPDATE_REJECTED' })
    expect(await storedRange(householdId, 7, 0)).toEqual(before)
    expect(await updateCount(householdId)).toBe(1)
    expect((await getDocumentMeta(ctx, householdId, 'cal'))?.seq).toBe(1)
  })

  it('accepts an identical resend and leaves the stored range unchanged', async () => {
    const householdId = newHouseholdId()
    await appendDocumentUpdate(ctx, householdId, appendInput('cal', [owned(7, 0, 3)]))
    const before = await storedRange(householdId, 7, 0)

    const seq = await appendDocumentUpdate(ctx, householdId, appendInput('cal', [owned(7, 0, 3)]))

    expect(seq).toBe(2)
    expect(await storedRange(householdId, 7, 0)).toEqual(before)
  })

  it('rejects a range that overlaps the end of a stored range', async () => {
    const householdId = newHouseholdId()
    await appendDocumentUpdate(ctx, householdId, appendInput('cal', [owned(7, 0, 4)]))

    const failure = await failureOf(
      appendDocumentUpdate(ctx, householdId, appendInput('cal', [taken(7, 2, 4)])),
    )

    expect(failure).toMatchObject({ code: 'DOCUMENT_UPDATE_REJECTED' })
    expect(await updateCount(householdId)).toBe(1)
    expect(await storedRange(householdId, 7, 2)).toBeUndefined()
  })

  it('rejects a range that starts inside a stored range', async () => {
    const householdId = newHouseholdId()
    await appendDocumentUpdate(ctx, householdId, appendInput('cal', [owned(7, 0, 10)]))

    const failure = await failureOf(
      appendDocumentUpdate(ctx, householdId, appendInput('cal', [taken(7, 5, 2)])),
    )

    expect(failure).toMatchObject({ code: 'DOCUMENT_UPDATE_REJECTED' })
    expect(await storedRange(householdId, 7, 5)).toBeUndefined()
  })

  it('rejects a range that covers a stored range', async () => {
    const householdId = newHouseholdId()
    await appendDocumentUpdate(ctx, householdId, appendInput('cal', [owned(7, 5, 2)]))

    const failure = await failureOf(
      appendDocumentUpdate(ctx, householdId, appendInput('cal', [taken(7, 0, 10)])),
    )

    expect(failure).toMatchObject({ code: 'DOCUMENT_UPDATE_REJECTED' })
    expect(await storedRange(householdId, 7, 0)).toBeUndefined()
  })

  it('accepts a range that starts right after a stored range', async () => {
    const householdId = newHouseholdId()
    await appendDocumentUpdate(ctx, householdId, appendInput('cal', [owned(7, 0, 3)]))

    expect(await appendDocumentUpdate(ctx, householdId, appendInput('cal', [taken(7, 3, 2)]))).toBe(
      2,
    )
  })

  it('rejects the loser of two parallel appends that claim the same range', async () => {
    const householdId = newHouseholdId()

    const results = await Promise.allSettled([
      appendDocumentUpdate(ctx, householdId, appendInput('cal', [owned(7, 0, 3)])),
      appendDocumentUpdate(ctx, householdId, appendInput('cal', [taken(7, 0, 3)])),
    ])

    const rejected = results.filter((result) => result.status === 'rejected')
    expect(rejected).toHaveLength(1)
    expect(rejected[0]?.reason).toMatchObject({ code: 'DOCUMENT_UPDATE_REJECTED' })
    expect(await updateCount(householdId)).toBe(1)
  })

  it('stores nothing when one of several ranges collides', async () => {
    const householdId = newHouseholdId()
    await appendDocumentUpdate(ctx, householdId, appendInput('cal', [owned(7, 0, 3)]))

    const failure = await failureOf(
      appendDocumentUpdate(ctx, householdId, appendInput('cal', [taken(8, 0, 1), taken(7, 1, 1)])),
    )

    expect(failure).toMatchObject({ code: 'DOCUMENT_UPDATE_REJECTED' })
    expect(await storedRange(householdId, 8, 0)).toBeUndefined()
  })
})

describe('listExists', () => {
  it('is true for a list of the household and false for the list of another household', async () => {
    const householdId = newHouseholdId()
    const other = newHouseholdId()
    const listId = newListId()
    await putList(ctx, other, listId)

    expect(await listExists(ctx, householdId, listId)).toBe(false)
    await putList(ctx, householdId, listId)
    expect(await listExists(ctx, householdId, listId)).toBe(true)
  })
})
