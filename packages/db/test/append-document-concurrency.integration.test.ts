import { PutCommand, QueryCommand } from '@aws-sdk/lib-dynamodb'
import { toEventId, toMemberId, type OriginRange } from '@family-hub/core'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  appendDocumentUpdate,
  householdPartition,
  lookupOriginRanges,
  updateKey,
} from '../src/index'
import { appendInput, range } from './document-fixtures'
import { createTestTable } from './create-test-table'
import { newHouseholdId } from './test-ids'

const ctx = await createTestTable()
const OWNER_A = toMemberId('mem_01HZX3K9M2Q7R8S5T6V0W1XY2A')
const OWNER_B = toMemberId('mem_01HZX3K9M2Q7R8S5T6V0W1XY2B')
const EVENT_B = toEventId('evt_01HZX3K9M2Q7R8S5T6V0W1XY2B')
const ROUNDS = 6

function rangeA(client: number, clock: number, length: number): OriginRange {
  return { ...range(client, clock, length), owner: OWNER_A }
}

function rangeB(client: number, clock: number, length: number): OriginRange {
  return { ...range(client, clock, length), eventId: EVENT_B, owner: OWNER_B }
}

async function storedRangeCount(householdId: string): Promise<number> {
  const result = await ctx.client.send(
    new QueryCommand({
      TableName: ctx.tableName,
      KeyConditionExpression: 'pk = :pk AND begins_with(sk, :prefix)',
      ExpressionAttributeValues: { ':pk': householdPartition(householdId), ':prefix': 'YR#cal#' },
    }),
  )
  return result.Items?.length ?? 0
}

async function raceRounds(first: OriginRange, second: OriginRange): Promise<void> {
  const households = Array.from({ length: ROUNDS }, () => newHouseholdId())
  const outcomes = await Promise.all(
    households.map((householdId) =>
      Promise.allSettled([
        appendDocumentUpdate(ctx, householdId, appendInput('cal', [first])),
        appendDocumentUpdate(ctx, householdId, appendInput('cal', [second])),
      ]),
    ),
  )
  for (const [index, results] of outcomes.entries()) {
    const rejected = results.filter((result) => result.status === 'rejected')
    expect(rejected).toHaveLength(1)
    expect(rejected[0]?.reason).toMatchObject({ code: 'DOCUMENT_UPDATE_REJECTED' })
    expect(await storedRangeCount(households[index] ?? '')).toBe(1)
  }
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('appendDocumentUpdate overlap under concurrency', () => {
  it('rejects one of two parallel appends whose ranges partly overlap', async () => {
    await raceRounds(rangeA(7, 0, 3), rangeB(7, 1, 3))
  })

  it('rejects one of two parallel appends when one range covers the other', async () => {
    await raceRounds(rangeA(7, 2, 1), rangeB(7, 0, 5))
  })
})

describe('appendDocumentUpdate range bounds', () => {
  it('rejects a range whose last clock does not fit the key', async () => {
    const householdId = newHouseholdId()
    await appendDocumentUpdate(ctx, householdId, appendInput('cal', [rangeA(7, 5, 2)]))

    const failure = await appendDocumentUpdate(
      ctx,
      householdId,
      appendInput('cal', [{ ...rangeB(7, 0, 1), length: 1e15 }]),
    ).catch((error: unknown) => error)

    expect(failure).toMatchObject({ code: 'DOCUMENT_UPDATE_REJECTED' })
    expect(await storedRangeCount(householdId)).toBe(1)
  })

  it('rejects a range whose clock is past the key width', async () => {
    const householdId = newHouseholdId()

    const failure = await appendDocumentUpdate(
      ctx,
      householdId,
      appendInput('cal', [rangeB(7, 1e12, 1)]),
    ).catch((error: unknown) => error)

    expect(failure).toMatchObject({ code: 'DOCUMENT_UPDATE_REJECTED' })
    expect(await storedRangeCount(householdId)).toBe(0)
  })

  it('rejects two ranges of one update that overlap and stores nothing', async () => {
    const householdId = newHouseholdId()

    const failure = await appendDocumentUpdate(
      ctx,
      householdId,
      appendInput('cal', [rangeA(7, 0, 3), rangeB(7, 1, 3)]),
    ).catch((error: unknown) => error)

    expect(failure).toMatchObject({ code: 'DOCUMENT_UPDATE_REJECTED' })
    expect(await storedRangeCount(householdId)).toBe(0)
  })

  it('accepts adjacent ranges of one update given in any order', async () => {
    const householdId = newHouseholdId()

    const seq = await appendDocumentUpdate(
      ctx,
      householdId,
      appendInput('cal', [rangeB(7, 3, 2), rangeA(7, 0, 3), rangeA(8, 0, 9)]),
    )

    expect(seq).toBe(1)
    expect(
      await lookupOriginRanges(ctx, householdId, { docId: 'cal' }, [{ client: 7, clock: 4 }]),
    ).toEqual([rangeB(7, 3, 2)])
  })
})

describe('appendDocumentUpdate retry pause', () => {
  it('waits between attempts before it gives up', async () => {
    const householdId = newHouseholdId()
    await appendDocumentUpdate(ctx, householdId, appendInput('cal'))
    await ctx.client.send(
      new PutCommand({
        TableName: ctx.tableName,
        Item: { ...updateKey(householdId, 'cal', 2), entity: 'docUpdate' },
      }),
    )
    const timers = vi.spyOn(globalThis, 'setTimeout')

    const failure = await appendDocumentUpdate(ctx, householdId, appendInput('cal')).catch(
      (error: unknown) => error,
    )

    expect(failure).toMatchObject({ code: 'CONFLICT' })
    const delays = timers.mock.calls.map(([, delay]) => delay ?? 0)
    const pauses = delays.filter((delay) => delay >= 10 && delay < 100)
    expect(pauses).toHaveLength(4)
    expect(pauses[0]).toBeGreaterThanOrEqual(10)
    expect(pauses[3]).toBeGreaterThanOrEqual(40)
  })
})
