import { gunzipSync } from 'node:zlib'
import type { SharedDocument } from '@family-hub/core'
import { describe, expect, it } from 'vitest'
import { compactDocument, copyDailySnapshot, loadDocumentState } from '../src/index'
import { createDynamoSnapshotStore } from '../src/documents/dynamo-snapshot-store'
import { appendEvents, openCalendar, sortedTitles } from './compaction-fixtures'
import { createTestTable } from './create-test-table'
import { NOW } from './document-fixtures'
import { newHouseholdId } from './test-ids'

const ctx = await createTestTable()
const DATE = '2026-01-01'

interface Stored {
  body: Uint8Array
  tags: Record<string, string>
}

function createBucket(): {
  objects: Map<string, Stored>
  putObject: (object: { key: string } & Stored) => Promise<void>
} {
  const objects = new Map<string, Stored>()
  return {
    objects,
    putObject: async ({ key, ...stored }): Promise<void> => {
      objects.set(key, stored)
      await Promise.resolve()
    },
  }
}

async function compacted(
  householdId: string,
  count: number,
  document?: SharedDocument,
): Promise<SharedDocument> {
  const appended = await appendEvents(ctx, householdId, count, document)
  await compactDocument(
    { householdId, docId: 'cal', force: true },
    { ctx, clock: { now: (): string => NOW } },
  )
  return appended
}

describe('F79 copyDailySnapshot', () => {
  it('copies the snapshot to the dated key', async () => {
    const householdId = newHouseholdId()
    await compacted(householdId, 200)
    const bucket = createBucket()

    await copyDailySnapshot({ householdId, docId: 'cal', date: DATE }, { ctx, ...bucket })

    expect([...bucket.objects.keys()]).toEqual([`${householdId}/docs/cal/daily/${DATE}.bin`])
    expect([...bucket.objects.values()].map((stored) => stored.tags)).toEqual([
      { retention: 'daily' },
    ])
  })

  it('does nothing when there is no snapshot', async () => {
    const householdId = newHouseholdId()
    await appendEvents(ctx, householdId, 3)
    const bucket = createBucket()

    await copyDailySnapshot({ householdId, docId: 'cal', date: DATE }, { ctx, ...bucket })

    expect(bucket.objects.size).toBe(0)
  })

  it('does nothing when the document does not exist', async () => {
    const bucket = createBucket()

    await copyDailySnapshot(
      { householdId: newHouseholdId(), docId: 'cal', date: DATE },
      { ctx, ...bucket },
    )

    expect(bucket.objects.size).toBe(0)
  })

  it('overwrites the copy of the same date', async () => {
    const householdId = newHouseholdId()
    const document = await compacted(householdId, 200)
    const bucket = createBucket()
    await copyDailySnapshot({ householdId, docId: 'cal', date: DATE }, { ctx, ...bucket })
    const first = [...bucket.objects.values()][0]?.body.byteLength

    await compacted(householdId, 50, document)
    await copyDailySnapshot({ householdId, docId: 'cal', date: DATE }, { ctx, ...bucket })

    expect(bucket.objects.size).toBe(1)
    expect([...bucket.objects.values()][0]?.body.byteLength).not.toBe(first)
  })

  it('keeps one copy per date', async () => {
    const householdId = newHouseholdId()
    await compacted(householdId, 200)
    const bucket = createBucket()

    await copyDailySnapshot({ householdId, docId: 'cal', date: DATE }, { ctx, ...bucket })
    await copyDailySnapshot({ householdId, docId: 'cal', date: '2026-01-02' }, { ctx, ...bucket })

    expect(bucket.objects.size).toBe(2)
  })

  it('rejects a date that is not yyyy-MM-dd without writing', async () => {
    const householdId = newHouseholdId()
    await compacted(householdId, 200)
    const bucket = createBucket()

    await expect(
      copyDailySnapshot({ householdId, docId: 'cal', date: '../2026' }, { ctx, ...bucket }),
    ).rejects.toThrow()
    expect(bucket.objects.size).toBe(0)
  })

  it('restores the same events after gunzipping the copy', async () => {
    const householdId = newHouseholdId()
    await compacted(householdId, 200)
    const bucket = createBucket()
    await copyDailySnapshot({ householdId, docId: 'cal', date: DATE }, { ctx, ...bucket })
    const copy = [...bucket.objects.values()][0]?.body ?? new Uint8Array()

    const restored = openCalendar(new Uint8Array(gunzipSync(copy)))

    const state = await loadDocumentState(ctx, householdId, { docId: 'cal' })
    const current = openCalendar(state.snapshot)
    expect(sortedTitles(restored.readCalendarEvents())).toEqual(
      sortedTitles(current.readCalendarEvents()),
    )
    expect(restored.readCalendarEvents()).toHaveLength(200)
    expect(
      await createDynamoSnapshotStore(ctx).read({ householdId, docId: 'cal', snapshotSeq: 200 }),
    ).toEqual(new Uint8Array(gunzipSync(copy)))
  })
})
