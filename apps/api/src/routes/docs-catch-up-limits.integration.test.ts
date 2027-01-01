import { randomBytes } from 'node:crypto'
import { gzipSync } from 'node:zlib'
import { PutCommand } from '@aws-sdk/lib-dynamodb'
import {
  DocumentStateResponseSchema,
  DocumentUpdatesResponseSchema,
  MAX_UPDATE_BYTES,
} from '@family-hub/core'
import { documentKey, snapshotChunkKey, updateKey, type DbContext } from '@family-hub/db'
import { describe, expect, it } from 'vitest'
import { seedHousehold } from '../isolation/two-households'
import { createTestDb } from '../testing/create-test-db'
import { readJson } from '../testing/read-json'
import { CLIENT_ID, createTestApp } from '../testing/test-app'

const UPDATED_AT = '2026-01-01T00:00:00.000Z'
const CHUNK_BYTES = 300_000
const SIX_MB = 6 * 1024 * 1024
const db = await createTestDb()
const { app } = createTestApp(db)

async function get(path: string, token: string): Promise<Response> {
  const headers = { 'X-Client-Id': CLIENT_ID, Authorization: `Bearer ${token}` }
  return await app.request(path, { headers })
}

async function putMeta(
  target: DbContext,
  householdId: string,
  meta: { seq: number; snapshotSeq: number },
): Promise<void> {
  const item = {
    ...documentKey(householdId, 'cal'),
    schemaVersion: 1,
    updatedAt: UPDATED_AT,
    ...meta,
  }
  await target.client.send(new PutCommand({ TableName: target.tableName, Item: item }))
}

async function putUpdates(
  target: DbContext,
  householdId: string,
  count: number,
  size: number,
): Promise<void> {
  const update = new Uint8Array(randomBytes(size))
  for (let seq = 1; seq <= count; seq += 1) {
    const item = { ...updateKey(householdId, 'cal', seq), entity: 'docUpdate', seq, update }
    await target.client.send(new PutCommand({ TableName: target.tableName, Item: item }))
  }
}

async function putSnapshot(
  target: DbContext,
  householdId: string,
  snapshotSeq: number,
  size: number,
): Promise<void> {
  const zipped = new Uint8Array(gzipSync(randomBytes(size)))
  for (let chunk = 0; chunk * CHUNK_BYTES < zipped.length; chunk += 1) {
    const data = zipped.subarray(chunk * CHUNK_BYTES, (chunk + 1) * CHUNK_BYTES)
    const key = snapshotChunkKey({ householdId, docId: 'cal', snapshotSeq, chunk })
    await target.client.send(
      new PutCommand({ TableName: target.tableName, Item: { ...key, data } }),
    )
  }
}

describe('catch-up page limits', () => {
  it('returns at most 1000 updates and leaves the rest for the next page', async () => {
    const household = await seedHousehold(db, 'limits-count')
    await putUpdates(db, household.householdId, 1001, 4)
    await putMeta(db, household.householdId, { seq: 1001, snapshotSeq: 0 })
    const token = household.tokens.adult ?? ''

    const first = await get('/api/docs/cal/updates?after=0', token)
    const page = DocumentUpdatesResponseSchema.parse(await readJson(first))
    const next = await get('/api/docs/cal/updates?after=1000', token)

    expect(page.seq).toBe(1001)
    expect(page.updates).toHaveLength(1000)
    expect(page.updates.at(-1)?.seq).toBe(1000)
    const rest = DocumentUpdatesResponseSchema.parse(await readJson(next))
    expect(rest.updates.map((entry) => entry.seq)).toEqual([1001])
  })

  it('keeps the state response under 6 MB with a large snapshot and a full page', async () => {
    const household = await seedHousehold(db, 'limits-size')
    await putUpdates(db, household.householdId, 20, MAX_UPDATE_BYTES)
    await putSnapshot(db, household.householdId, 1, 3_000_000)
    await putMeta(db, household.householdId, { seq: 20, snapshotSeq: 1 })

    const response = await get('/api/docs/cal', household.tokens.adult ?? '')

    const body = await response.text()
    expect(body.length).toBeLessThan(SIX_MB)
    const state = DocumentStateResponseSchema.parse(JSON.parse(body))
    expect(state.snapshot?.length).toBeGreaterThan(3_900_000)
    expect(state.updates.length).toBeGreaterThan(0)
    expect(state.updates.length).toBeLessThan(19)
    expect(state.updates[0]?.seq).toBe(2)
  })
})
