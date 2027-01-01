import { DeleteCommand, GetCommand, PutCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb'
import { describe, expect, it } from 'vitest'
import { compactDocument, updateKey } from '../src/index'
import { createDynamoSnapshotStore } from '../src/documents/dynamo-snapshot-store'
import { appendEvents, itemsWithPrefix } from './compaction-fixtures'
import { createTestTable } from './create-test-table'
import { NOW } from './document-fixtures'
import { newHouseholdId } from './test-ids'

const ctx = await createTestTable()
const deps = { ctx, clock: { now: (): string => NOW } }
const THREE_DAYS_LATER = Date.parse(NOW) / 1000 + 259_200

async function getUpdate(householdId: string, seq: number): Promise<Record<string, unknown>> {
  const result = await ctx.client.send(
    new GetCommand({ TableName: ctx.tableName, Key: updateKey(householdId, 'cal', seq) }),
  )
  return result.Item ?? {}
}

async function removeTtl(items: Record<string, unknown>[]): Promise<void> {
  for (const item of items) {
    await ctx.client.send(
      new UpdateCommand({
        TableName: ctx.tableName,
        Key: { pk: item['pk'], sk: item['sk'] },
        UpdateExpression: 'REMOVE #ttl',
        ExpressionAttributeNames: { '#ttl': 'ttl' },
      }),
    )
  }
}

describe('compactDocument guards', () => {
  it('sets a ttl of exactly 259200 seconds after the clock on compacted updates', async () => {
    const householdId = newHouseholdId()
    await appendEvents(ctx, householdId, 200)

    await compactDocument({ householdId, docId: 'cal' }, deps)

    expect((await getUpdate(householdId, 1))['ttl']).toBe(THREE_DAYS_LATER)
  })

  it('sets no ttl on an update that landed after the meta was read', async () => {
    const householdId = newHouseholdId()
    await appendEvents(ctx, householdId, 200)
    const last = await getUpdate(householdId, 200)
    await ctx.client.send(
      new PutCommand({
        TableName: ctx.tableName,
        Item: { ...last, ...updateKey(householdId, 'cal', 201), seq: 201 },
      }),
    )

    const result = await compactDocument({ householdId, docId: 'cal' }, deps)

    expect(result).toEqual({ compacted: true, snapshotSeq: 200 })
    expect((await getUpdate(householdId, 200))['ttl']).toBe(THREE_DAYS_LATER)
    expect((await getUpdate(householdId, 201))['ttl']).toBeUndefined()
  })

  it('creates no stub item when an update expires while the job runs', async () => {
    const householdId = newHouseholdId()
    await appendEvents(ctx, householdId, 200)
    const store = createDynamoSnapshotStore(ctx)
    const expiring = {
      ...store,
      write: async (input: Parameters<typeof store.write>[0]): Promise<void> => {
        await store.write(input)
        await ctx.client.send(
          new DeleteCommand({ TableName: ctx.tableName, Key: updateKey(householdId, 'cal', 5) }),
        )
      },
    }

    const result = await compactDocument(
      { householdId, docId: 'cal' },
      { ...deps, snapshots: expiring },
    )

    expect(result).toEqual({ compacted: true, snapshotSeq: 200 })
    expect(await getUpdate(householdId, 5)).toEqual({})
  })

  it('a retried job sets the missing ttl on compacted updates and the previous snapshot', async () => {
    const householdId = newHouseholdId()
    const document = await appendEvents(ctx, householdId, 200)
    await compactDocument({ householdId, docId: 'cal' }, deps)
    await appendEvents(ctx, householdId, 200, document)
    await compactDocument({ householdId, docId: 'cal' }, deps)
    const updates = await itemsWithPrefix(ctx, householdId, 'UPD#cal#')
    const oldChunks = await itemsWithPrefix(ctx, householdId, 'SNAP#cal#000000000200#')
    await removeTtl([...updates.slice(0, 7), ...updates.slice(300, 303), ...oldChunks])

    const result = await compactDocument({ householdId, docId: 'cal' }, deps)

    expect(result).toEqual({ compacted: false })
    const after = await itemsWithPrefix(ctx, householdId, 'UPD#cal#')
    const afterChunks = await itemsWithPrefix(ctx, householdId, 'SNAP#cal#000000000200#')
    expect(after.every((item) => item['ttl'] === THREE_DAYS_LATER)).toBe(true)
    expect(afterChunks.every((item) => item['ttl'] === THREE_DAYS_LATER)).toBe(true)
    const newest = await itemsWithPrefix(ctx, householdId, 'SNAP#cal#000000000400#')
    expect(newest.every((item) => item['ttl'] === undefined)).toBe(true)
  })

  it('a retried job leaves updates newer than the snapshot without a ttl', async () => {
    const householdId = newHouseholdId()
    const document = await appendEvents(ctx, householdId, 200)
    await compactDocument({ householdId, docId: 'cal' }, deps)
    await appendEvents(ctx, householdId, 3, document)

    await compactDocument({ householdId, docId: 'cal' }, deps)

    expect((await getUpdate(householdId, 203))['ttl']).toBeUndefined()
  })
})
