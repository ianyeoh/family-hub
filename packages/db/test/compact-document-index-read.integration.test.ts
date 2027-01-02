import { describe, expect, it } from 'vitest'
import { compactDocument } from '../src/index'
import { createDynamoSnapshotStore } from '../src/documents/dynamo-snapshot-store'
import { appendEvents } from './compaction-fixtures'
import { createTestTable } from './create-test-table'
import { NOW } from './document-fixtures'
import { indexItems, seedCalendar } from './index-fixtures'
import { newHouseholdId } from './test-ids'

const ctx = await createTestTable()
const SNAPSHOT_DELAY_MS = 150

function watchIndexReads(events: string[]): () => void {
  const name = `index-reads-${String(Math.random())}`
  ctx.client.middlewareStack.add(
    (next, context) =>
      async (args): ReturnType<typeof next> => {
        const { input } = args
        const prefix = 'ExpressionAttributeValues' in input ? input.ExpressionAttributeValues : null
        if (
          context.commandName === 'QueryCommand' &&
          String(prefix?.[':prefix']).startsWith('YR#')
        ) {
          events.push('index-read')
        }
        return await next(args)
      },
    { step: 'initialize', name },
  )
  return () => ctx.client.middlewareStack.remove(name)
}

function slowSnapshots(events: string[]): ReturnType<typeof createDynamoSnapshotStore> {
  const store = createDynamoSnapshotStore(ctx)
  return {
    ...store,
    write: async (input): Promise<void> => {
      await new Promise((done) => setTimeout(done, SNAPSHOT_DELAY_MS))
      await store.write(input)
      events.push('snapshot-written')
    },
  }
}

describe('compactDocument index read', () => {
  it('reads the stored index while the snapshot is written', async () => {
    const householdId = newHouseholdId()
    await appendEvents(ctx, householdId, 200)
    const events: string[] = []
    const stop = watchIndexReads(events)

    await compactDocument(
      { householdId, docId: 'cal' },
      { ctx, clock: { now: (): string => NOW }, snapshots: slowSnapshots(events) },
    )
    stop()

    expect(events).toEqual(['index-read', 'snapshot-written'])
  })

  it('still expires replaced ranges after the overlapped read', async () => {
    const householdId = newHouseholdId()
    await seedCalendar(ctx, householdId, 1, 199)

    await compactDocument(
      { householdId, docId: 'cal' },
      { ctx, clock: { now: (): string => NOW }, snapshots: slowSnapshots([]) },
    )

    const items = await indexItems(ctx, householdId)
    expect(items.filter((item) => item['ttl'] !== undefined)).toHaveLength(198)
  })
})
