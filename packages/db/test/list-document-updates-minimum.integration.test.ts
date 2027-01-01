import { PutCommand } from '@aws-sdk/lib-dynamodb'
import { describe, expect, it, vi } from 'vitest'
import { listDocumentUpdates, updateKey } from '../src/index'
import { createTestTable } from './create-test-table'
import { newHouseholdId } from './test-ids'

vi.mock('@family-hub/core', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@family-hub/core')>()),
  CATCH_UP_PAGE_MAX_BYTES: 10,
}))

const ctx = await createTestTable()

describe('listDocumentUpdates page minimum', () => {
  it('returns the first update alone when it is larger than the page byte limit', async () => {
    const householdId = newHouseholdId()
    for (const seq of [1, 2]) {
      const item = {
        ...updateKey(householdId, 'cal', seq),
        entity: 'docUpdate',
        seq,
        update: new Uint8Array(64).fill(seq),
      }
      await ctx.client.send(new PutCommand({ TableName: ctx.tableName, Item: item }))
    }

    const page = await listDocumentUpdates(ctx, householdId, {
      docId: 'cal',
      afterSeq: 0,
      limit: 100,
    })

    expect(page.map((stored) => stored.seq)).toEqual([1])
  })
})
