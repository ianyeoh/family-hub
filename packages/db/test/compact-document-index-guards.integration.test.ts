import { UpdateCommand } from '@aws-sdk/lib-dynamodb'
import { describe, expect, it } from 'vitest'
import { compactDocument, documentKey } from '../src/index'
import { setItemTtl } from '../src/documents/set-item-ttl'
import { createDynamoSnapshotStore } from '../src/documents/dynamo-snapshot-store'
import { appendEvents } from './compaction-fixtures'
import { createTestTable } from './create-test-table'
import { NOW } from './document-fixtures'
import { indexItems, seedCalendar } from './index-fixtures'
import { newHouseholdId } from './test-ids'

const ctx = await createTestTable()
const deps = { ctx, clock: { now: (): string => NOW } }

describe('compactDocument index rebuild guards', () => {
  it('skips the rebuild when the snapshotSeq condition fails', async () => {
    const householdId = newHouseholdId()
    await appendEvents(ctx, householdId, 200)
    const logs: object[] = []
    const store = createDynamoSnapshotStore(ctx)
    const racing = {
      ...store,
      write: async (input: Parameters<typeof store.write>[0]): Promise<void> => {
        await store.write(input)
        await ctx.client.send(
          new UpdateCommand({
            TableName: ctx.tableName,
            Key: documentKey(householdId, 'cal'),
            UpdateExpression: 'SET snapshotSeq = :n',
            ExpressionAttributeValues: { ':n': input.snapshotSeq },
          }),
        )
      },
    }

    const result = await compactDocument(
      { householdId, docId: 'cal' },
      {
        ctx,
        clock: { now: (): string => NOW },
        snapshots: racing,
        writeLog: (entry): void => {
          logs.push(entry)
        },
      },
    )

    expect(result).toEqual({ compacted: false })
    expect(await indexItems(ctx, householdId)).toEqual([])
    expect(logs).toEqual([])
  })

  it('clears the ttl of a range whose values are live', async () => {
    const householdId = newHouseholdId()
    await seedCalendar(ctx, householdId, 200)
    const [first] = await indexItems(ctx, householdId)
    await setItemTtl(ctx, { pk: first?.['pk'], sk: first?.['sk'] }, 1)

    await compactDocument({ householdId, docId: 'cal' }, deps)

    expect((await indexItems(ctx, householdId)).every((item) => item['ttl'] === undefined)).toBe(
      true,
    )
  })

  it('keeps the first ttl of a replaced range on a later compaction', async () => {
    const householdId = newHouseholdId()
    const seeded = await seedCalendar(ctx, householdId, 1, 199)
    await compactDocument({ householdId, docId: 'cal' }, deps)
    const firstTtl = (await indexItems(ctx, householdId)).find((item) => item['ttl'] !== undefined)
    await appendEvents(ctx, householdId, 200, seeded.document)

    await compactDocument(
      { householdId, docId: 'cal' },
      { ctx, clock: { now: (): string => '2026-01-02T00:00:00.000Z' } },
    )

    const after = (await indexItems(ctx, householdId)).find(
      (item) => item['sk'] === firstTtl?.['sk'],
    )
    expect(after?.['ttl']).toBe(firstTtl?.['ttl'])
  })
})
