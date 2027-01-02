import { QueryCommand } from '@aws-sdk/lib-dynamodb'
import { describe, expect, it } from 'vitest'
import { appendDocumentUpdate, householdPartition } from '../src/index'
import { appendInput } from './document-fixtures'
import { observeWrites } from './observe-writes'
import { createTestTable } from './create-test-table'
import { newHouseholdId } from './test-ids'

const ctx = await createTestTable()

async function storedUpdates(householdId: string): Promise<number> {
  const result = await ctx.client.send(
    new QueryCommand({
      TableName: ctx.tableName,
      KeyConditionExpression: 'pk = :pk AND begins_with(sk, :prefix)',
      ExpressionAttributeValues: { ':pk': householdPartition(householdId), ':prefix': 'UPD#cal#' },
    }),
  )
  return result.Items?.length ?? 0
}

describe('D4 append with an expected sequence', () => {
  it('appends when the document is still at the expected sequence', async () => {
    const householdId = newHouseholdId()

    const first = await appendDocumentUpdate(ctx, householdId, {
      ...appendInput('cal'),
      expectedSeq: 0,
    })
    const second = await appendDocumentUpdate(ctx, householdId, {
      ...appendInput('cal'),
      expectedSeq: 1,
    })

    expect([first, second]).toEqual([1, 2])
  })

  it('refuses with CONFLICT and stores nothing when the sequence moved', async () => {
    const householdId = newHouseholdId()
    await appendDocumentUpdate(ctx, householdId, appendInput('cal'))

    await expect(
      appendDocumentUpdate(ctx, householdId, { ...appendInput('cal'), expectedSeq: 0 }),
    ).rejects.toMatchObject({ code: 'CONFLICT' })

    expect(await storedUpdates(householdId)).toBe(1)
  })

  it('fails a stale sequence on the first write without retrying', async () => {
    const householdId = newHouseholdId()
    await appendDocumentUpdate(ctx, householdId, appendInput('cal'))
    const { observed, writes } = observeWrites(ctx)

    await expect(
      appendDocumentUpdate(observed, householdId, {
        ...appendInput('cal'),
        expectedSeq: 0,
      }),
    ).rejects.toMatchObject({ code: 'CONFLICT' })

    expect(writes()).toBe(1)
  })

  it('lets one of several racing appends at the same sequence win', async () => {
    const householdId = newHouseholdId()

    const results = await Promise.allSettled(
      Array.from({ length: 5 }, () =>
        appendDocumentUpdate(ctx, householdId, { ...appendInput('cal'), expectedSeq: 0 }),
      ),
    )

    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1)
    expect(await storedUpdates(householdId)).toBe(1)
  })
})
