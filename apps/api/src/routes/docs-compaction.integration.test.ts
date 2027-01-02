import { gzipSync } from 'node:zlib'
import { PutCommand } from '@aws-sdk/lib-dynamodb'
import { SCHEMA_VERSION, type JobMessage } from '@family-hub/core'
import { documentKey, snapshotChunkKey, type DbContext } from '@family-hub/db'
import { describe, expect, it } from 'vitest'
import { seedHousehold } from '../isolation/two-households'
import { createTestDb } from '../testing/create-test-db'
import { postDoc } from '../testing/docs-request'
import { changeUpdate, eventCreate, toBase64 } from '../testing/document-updates'
import { createTestApp } from '../testing/test-app'

const db = await createTestDb()
const sent: JobMessage[] = []
let failSend = false
const { app, logs } = createTestApp(db, {
  enqueueJob: (message) => {
    if (failSend) return Promise.reject(new Error('queue down'))
    sent.push(message)
    return Promise.resolve()
  },
})

async function seedSeq(
  db: DbContext,
  householdId: string,
  seq: number,
  snapshotSeq = 0,
): Promise<void> {
  if (snapshotSeq > 0) {
    await db.client.send(
      new PutCommand({
        TableName: db.tableName,
        Item: {
          ...snapshotChunkKey({ householdId, docId: 'cal', snapshotSeq, chunk: 0 }),
          entity: 'docSnapshot',
          hhId: householdId,
          docId: 'cal',
          snapshotSeq,
          chunk: 0,
          data: new Uint8Array(gzipSync(new Uint8Array(0))),
        },
      }),
    )
  }
  await db.client.send(
    new PutCommand({
      TableName: db.tableName,
      Item: {
        ...documentKey(householdId, 'cal'),
        entity: 'docMeta',
        hhId: householdId,
        docId: 'cal',
        seq,
        snapshotSeq,
        schemaVersion: SCHEMA_VERSION,
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
    }),
  )
}

async function appendOne(
  suffix: string,
  seq: number,
  snapshotSeq = 0,
): Promise<{ response: Response; id: string }> {
  const household = await seedHousehold(db, `compact-${suffix}`)
  await seedSeq(db, household.householdId, seq, snapshotSeq)
  const { update } = changeUpdate('cal', household.memberIds.admin ?? '', eventCreate())
  const response = await postDoc(app, 'cal', household.tokens.admin, { update: toBase64(update) })
  return { response, id: household.householdId }
}

describe('C1 document compaction trigger', () => {
  it('queues one doc.compact job when the 200th update lands', async () => {
    sent.length = 0

    const { response, id } = await appendOne('at-threshold', 199)

    expect(response.status).toBe(200)
    expect(sent).toEqual([{ type: 'doc.compact', householdId: id, docId: 'cal' }])
  })

  it('queues nothing when fewer than 200 updates are new', async () => {
    sent.length = 0

    const { response } = await appendOne('below-threshold', 198)

    expect(response.status).toBe(200)
    expect(sent).toEqual([])
  })

  it('queues nothing when fewer than 200 updates are new since the last snapshot', async () => {
    sent.length = 0

    const { response } = await appendOne('after-snapshot', 398, 200)

    expect(response.status).toBe(200)
    expect(sent).toEqual([])
  })

  it('queues a job again once 200 updates are new since the last snapshot', async () => {
    sent.length = 0

    const { response, id } = await appendOne('next-window', 398, 199)

    expect(response.status).toBe(200)
    expect(sent).toEqual([{ type: 'doc.compact', householdId: id, docId: 'cal' }])
  })

  it('still returns 200 when the queue send fails', async () => {
    failSend = true
    logs.length = 0

    const { response } = await appendOne('queue-down', 199)
    failSend = false

    expect(response.status).toBe(200)
    expect(logs).toContainEqual(
      expect.objectContaining({ level: 'warn', code: 'JOB_ENQUEUE_FAILED' }),
    )
    expect(JSON.stringify(logs)).not.toContain('queue down')
  })
})
