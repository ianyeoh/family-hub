import { PutCommand } from '@aws-sdk/lib-dynamodb'
import { CATCH_UP_PAGE_MAX_BYTES, MAX_UPDATE_BYTES } from '@family-hub/core'
import { describe, expect, it } from 'vitest'
import { listDocumentUpdates, updateKey, type DbContext } from '../src/index'
import { createTestTable } from './create-test-table'
import { newHouseholdId } from './test-ids'

const ctx = await createTestTable()

async function putUpdates(
  target: DbContext,
  householdId: string,
  count: number,
  size: number,
): Promise<void> {
  for (let seq = 1; seq <= count; seq += 1) {
    await target.client.send(
      new PutCommand({
        TableName: target.tableName,
        Item: {
          ...updateKey(householdId, 'cal', seq),
          entity: 'docUpdate',
          seq,
          update: new Uint8Array(size).fill(seq),
        },
      }),
    )
  }
}

describe('listDocumentUpdates', () => {
  it('returns updates after the given seq in order', async () => {
    const householdId = newHouseholdId()
    await putUpdates(ctx, householdId, 6, 4)

    const updates = await listDocumentUpdates(ctx, householdId, {
      docId: 'cal',
      afterSeq: 2,
      limit: 100,
    })

    expect(updates.map((stored) => stored.seq)).toEqual([3, 4, 5, 6])
    expect(updates[0]?.update).toEqual(new Uint8Array(4).fill(3))
  })

  it('returns an empty list when the caller is current', async () => {
    const householdId = newHouseholdId()
    await putUpdates(ctx, householdId, 3, 4)

    const updates = await listDocumentUpdates(ctx, householdId, {
      docId: 'cal',
      afterSeq: 3,
      limit: 100,
    })

    expect(updates).toEqual([])
  })

  it('stops at the page byte limit and returns at least one update', async () => {
    const householdId = newHouseholdId()
    await putUpdates(ctx, householdId, 14, MAX_UPDATE_BYTES)

    const page = await listDocumentUpdates(ctx, householdId, {
      docId: 'cal',
      afterSeq: 0,
      limit: 100,
    })

    const base64Bytes = page.reduce(
      (sum, stored) => sum + Math.ceil(stored.update.length / 3) * 4,
      0,
    )
    expect(page.length).toBeGreaterThan(0)
    expect(page.length).toBeLessThan(14)
    expect(base64Bytes).toBeLessThanOrEqual(CATCH_UP_PAGE_MAX_BYTES)
    expect(page.map((stored) => stored.seq)).toEqual(page.map((_, index) => index + 1))
  })

  it('stops at the update count limit', async () => {
    const householdId = newHouseholdId()
    await putUpdates(ctx, householdId, 5, 4)

    const page = await listDocumentUpdates(ctx, householdId, {
      docId: 'cal',
      afterSeq: 0,
      limit: 2,
    })

    expect(page.map((stored) => stored.seq)).toEqual([1, 2])
  })
})
