import { randomBytes } from 'node:crypto'
import { GetCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb'
import { UPDATE_TTL_AFTER_COMPACTION_SECONDS } from '@family-hub/core'
import { describe, expect, it } from 'vitest'
import { compactDocument, documentKey, getDocumentMeta, loadDocumentState } from '../src/index'
import { createDynamoSnapshotStore } from '../src/documents/dynamo-snapshot-store'
import { appendEvents, itemsWithPrefix, openCalendar, sortedTitles } from './compaction-fixtures'
import { createTestTable } from './create-test-table'
import { NOW } from './document-fixtures'
import { newHouseholdId } from './test-ids'

const ctx = await createTestTable()
const deps = { ctx, clock: { now: (): string => NOW } }
const EXPECTED_TTL = Date.parse(NOW) / 1000 + UPDATE_TTL_AFTER_COMPACTION_SECONDS

function bytesIn(value: unknown): number {
  return value instanceof Uint8Array ? value.byteLength : Number.POSITIVE_INFINITY
}

async function restore(householdId: string): Promise<string[]> {
  const state = await loadDocumentState(ctx, householdId, { docId: 'cal' })
  const restored = openCalendar(state.snapshot.length === 0 ? undefined : state.snapshot)
  for (const stored of state.updates) restored.applyRemoteUpdate(stored.update)
  return sortedTitles(restored.readCalendarEvents())
}

describe('compactDocument', () => {
  it('does nothing when fewer than 200 updates are new', async () => {
    const householdId = newHouseholdId()
    await appendEvents(ctx, householdId, 199)

    expect(await compactDocument({ householdId, docId: 'cal' }, deps)).toEqual({ compacted: false })
    expect((await getDocumentMeta(ctx, householdId, 'cal'))?.snapshotSeq).toBe(0)
    expect(await itemsWithPrefix(ctx, householdId, 'SNAP#')).toEqual([])
  })

  it('writes a snapshot at the latest seq when 200 updates are new', async () => {
    const householdId = newHouseholdId()
    await appendEvents(ctx, householdId, 250)

    const result = await compactDocument({ householdId, docId: 'cal' }, deps)

    expect(result).toEqual({ compacted: true, snapshotSeq: 250 })
    expect((await getDocumentMeta(ctx, householdId, 'cal'))?.snapshotSeq).toBe(250)
    expect(await itemsWithPrefix(ctx, householdId, 'SNAP#cal#000000000250#')).toHaveLength(1)
  })

  it('loads the same events from snapshot plus tail as from all updates', async () => {
    const householdId = newHouseholdId()
    const document = await appendEvents(ctx, householdId, 200)
    await compactDocument({ householdId, docId: 'cal' }, deps)
    await appendEvents(ctx, householdId, 5, document)

    const state = await loadDocumentState(ctx, householdId, { docId: 'cal' })

    expect(state.snapshotSeq).toBe(200)
    expect(state.updates).toHaveLength(5)
    expect(await restore(householdId)).toEqual(sortedTitles(document.readCalendarEvents()))
  })

  it('sets a 3 day ttl on compacted updates and on the previous snapshot chunks and deletes none', async () => {
    const householdId = newHouseholdId()
    const document = await appendEvents(ctx, householdId, 200)
    await compactDocument({ householdId, docId: 'cal' }, deps)
    await appendEvents(ctx, householdId, 200, document)

    await compactDocument({ householdId, docId: 'cal' }, deps)

    const updates = await itemsWithPrefix(ctx, householdId, 'UPD#cal#')
    const oldChunks = await itemsWithPrefix(ctx, householdId, 'SNAP#cal#000000000200#')
    const newChunks = await itemsWithPrefix(ctx, householdId, 'SNAP#cal#000000000400#')
    expect(updates).toHaveLength(400)
    expect(updates.every((item) => item['ttl'] === EXPECTED_TTL)).toBe(true)
    expect(oldChunks.length).toBeGreaterThan(0)
    expect(oldChunks.every((item) => item['ttl'] === EXPECTED_TTL)).toBe(true)
    expect(newChunks.every((item) => item['ttl'] === undefined)).toBe(true)
  })

  it('splits a snapshot over 300,000 B into chunks and reads it back', async () => {
    const householdId = newHouseholdId()
    const store = createDynamoSnapshotStore(ctx)
    const bytes = new Uint8Array(randomBytes(700_000))

    await store.write({ householdId, docId: 'cal', snapshotSeq: 9, bytes })

    const chunks = await itemsWithPrefix(ctx, householdId, 'SNAP#cal#000000000009#')
    expect(chunks.length).toBeGreaterThanOrEqual(3)
    for (const chunk of chunks) {
      expect(bytesIn(chunk['data'])).toBeLessThanOrEqual(300_000)
    }
    expect(await store.read({ householdId, docId: 'cal', snapshotSeq: 9 })).toEqual(bytes)
  })

  it('returns null for a snapshot that was never written', async () => {
    const store = createDynamoSnapshotStore(ctx)

    expect(
      await store.read({ householdId: newHouseholdId(), docId: 'cal', snapshotSeq: 3 }),
    ).toBeNull()
  })

  it('keeps the old snapshot when the seq condition fails', async () => {
    const householdId = newHouseholdId()
    const document = await appendEvents(ctx, householdId, 200)
    await compactDocument({ householdId, docId: 'cal' }, deps)
    await appendEvents(ctx, householdId, 200, document)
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
      { ...deps, snapshots: racing },
    )

    expect(result).toEqual({ compacted: false })
    const oldChunks = await itemsWithPrefix(ctx, householdId, 'SNAP#cal#000000000200#')
    expect(oldChunks.every((item) => item['ttl'] === undefined)).toBe(true)
    const first = await ctx.client.send(
      new GetCommand({
        TableName: ctx.tableName,
        Key: { pk: oldChunks[0]?.['pk'], sk: oldChunks[0]?.['sk'] },
      }),
    )
    expect(first.Item).toBeDefined()
  })

  it('compacts a second time from the first snapshot plus its tail', async () => {
    const householdId = newHouseholdId()
    const document = await appendEvents(ctx, householdId, 200)
    await compactDocument({ householdId, docId: 'cal' }, deps)
    await appendEvents(ctx, householdId, 200, document)

    const result = await compactDocument({ householdId, docId: 'cal' }, deps)

    expect(result).toEqual({ compacted: true, snapshotSeq: 400 })
    expect(await restore(householdId)).toEqual(sortedTitles(document.readCalendarEvents()))
    expect(await restore(householdId)).toHaveLength(400)
  })
})
