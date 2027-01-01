import { gzipSync } from 'node:zlib'
import { PutCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb'
import {
  DocumentStateResponseSchema,
  DocumentUpdatesResponseSchema,
  toEventId,
  type SharedDocument,
} from '@family-hub/core'
import { buildCalendarEvent } from '@family-hub/core/testing'
import { documentKey, snapshotChunkKey } from '@family-hub/db'
import { describe, expect, it } from 'vitest'
import { seedHousehold, type HouseholdWorld } from '../isolation/two-households'
import { createTestDb } from '../testing/create-test-db'
import { postDoc } from '../testing/docs-request'
import { openDocument, toBase64 } from '../testing/document-updates'
import { newId } from '../testing/new-id'
import { readJson } from '../testing/read-json'
import { CLIENT_ID, createTestApp } from '../testing/test-app'

const db = await createTestDb()
const { app } = createTestApp(db)

async function get(path: string, token: string): Promise<Response> {
  const headers = { 'X-Client-Id': CLIENT_ID, Authorization: `Bearer ${token}` }
  return await app.request(path, { headers })
}

async function fill(
  household: HouseholdWorld,
  count: number,
): Promise<{ document: SharedDocument; updates: Uint8Array[] }> {
  const token = household.tokens.adult ?? ''
  const document = openDocument('cal', household.memberIds.adult ?? '')
  const updates: Uint8Array[] = []
  for (let index = 0; index < count; index += 1) {
    const event = buildCalendarEvent({ id: toEventId(newId('evt')), title: `e${String(index)}` })
    const update = document.applyLocalChange({ kind: 'event.create', event })
    await postDoc(app, 'cal', token, { update: toBase64(update) })
    updates.push(update)
  }
  return { document, updates }
}

async function storeSnapshot(
  household: HouseholdWorld,
  snapshotSeq: number,
  state: Uint8Array,
  chunks: number,
): Promise<void> {
  const zipped = new Uint8Array(gzipSync(state))
  const size = Math.ceil(zipped.length / chunks)
  for (let chunk = 0; chunk < chunks; chunk += 1) {
    const data = zipped.subarray(chunk * size, (chunk + 1) * size)
    const address = { householdId: household.householdId, docId: 'cal', snapshotSeq, chunk }
    await db.client.send(
      new PutCommand({ TableName: db.tableName, Item: { ...snapshotChunkKey(address), data } }),
    )
  }
  await db.client.send(
    new UpdateCommand({
      TableName: db.tableName,
      Key: documentKey(household.householdId, 'cal'),
      UpdateExpression: 'SET snapshotSeq = :n',
      ExpressionAttributeValues: { ':n': snapshotSeq },
    }),
  )
}

function titles(document: SharedDocument): string[] {
  return document
    .readCalendarEvents()
    .map((event) => event.title)
    .sort()
}

describe('catch-up read routes', () => {
  it('returns the snapshot and the tail for a new device', async () => {
    const household = await seedHousehold(db, 'catch-new')
    const { document, updates } = await fill(household, 4)
    const base = openDocument('cal', household.memberIds.adult ?? '')
    for (const update of updates.slice(0, 2)) base.applyRemoteUpdate(update)
    await storeSnapshot(household, 2, base.encodeState(), 1)

    const response = await get('/api/docs/cal', household.tokens.adult ?? '')

    const state = DocumentStateResponseSchema.parse(await readJson(response))
    expect(state).toMatchObject({ docId: 'cal', seq: 4, snapshotSeq: 2 })
    expect(state.updates.map((entry) => entry.seq)).toEqual([3, 4])
    const device = openDocument(
      'cal',
      household.memberIds.adult ?? '',
      Buffer.from(state.snapshot ?? '', 'base64'),
    )
    for (const entry of state.updates) device.applyRemoteUpdate(Buffer.from(entry.update, 'base64'))
    expect(titles(device)).toEqual(titles(document))
  })

  it('joins and gunzips a snapshot stored in three chunks', async () => {
    const household = await seedHousehold(db, 'catch-chunks')
    const { document } = await fill(household, 3)
    await storeSnapshot(household, 3, document.encodeState(), 3)

    const response = await get('/api/docs/cal', household.tokens.adult ?? '')

    const state = DocumentStateResponseSchema.parse(await readJson(response))
    expect(state.updates).toEqual([])
    const device = openDocument(
      'cal',
      household.memberIds.adult ?? '',
      Buffer.from(state.snapshot ?? '', 'base64'),
    )
    expect(titles(device)).toEqual(titles(document))
  })

  it('returns only newer updates for a caller at seq 5', async () => {
    const household = await seedHousehold(db, 'catch-after')
    await fill(household, 7)

    const response = await get('/api/docs/cal/updates?after=5', household.tokens.adult ?? '')

    const page = DocumentUpdatesResponseSchema.parse(await readJson(response))
    expect(page).toMatchObject({ seq: 7, snapshotSeq: 0 })
    expect(page.updates.map((entry) => entry.seq)).toEqual([6, 7])
  })

  it('tells a caller below snapshotSeq to load the state', async () => {
    const household = await seedHousehold(db, 'catch-below')
    const { document } = await fill(household, 6)
    await storeSnapshot(household, 4, document.encodeState(), 1)

    const response = await get('/api/docs/cal/updates?after=1', household.tokens.adult ?? '')

    const page = DocumentUpdatesResponseSchema.parse(await readJson(response))
    expect(page.snapshotSeq).toBe(4)
    expect(page.updates.map((entry) => entry.seq)).toEqual([5, 6])
  })

  it('returns seq 0 for an empty calendar', async () => {
    const household = await seedHousehold(db, 'catch-empty')

    const response = await get('/api/docs/cal', household.tokens.adult ?? '')

    expect(DocumentStateResponseSchema.parse(await readJson(response))).toEqual({
      docId: 'cal',
      seq: 0,
      snapshotSeq: 0,
      snapshot: null,
      updates: [],
    })
  })

  it('returns seq 0 for a list with no updates', async () => {
    const household = await seedHousehold(db, 'catch-list')
    const token = household.tokens.adult ?? ''

    const state = await get(`/api/docs/${household.listId}`, token)
    const page = await get(`/api/docs/${household.listId}/updates?after=0`, token)

    expect(DocumentStateResponseSchema.parse(await readJson(state)).seq).toBe(0)
    expect(DocumentUpdatesResponseSchema.parse(await readJson(page))).toEqual({
      seq: 0,
      snapshotSeq: 0,
      updates: [],
    })
  })

  it('returns 404 NOT_FOUND for an unknown list id', async () => {
    const household = await seedHousehold(db, 'catch-404')
    const token = household.tokens.adult ?? ''

    for (const path of [`/api/docs/${newId('lst')}`, `/api/docs/${newId('lst')}/updates?after=0`]) {
      const response = await get(path, token)
      expect(response.status).toBe(404)
    }
  })

  it('rejects a missing or negative after', async () => {
    const household = await seedHousehold(db, 'catch-after-bad')
    const token = household.tokens.adult ?? ''

    expect((await get('/api/docs/cal/updates', token)).status).toBe(400)
    expect((await get('/api/docs/cal/updates?after=-1', token)).status).toBe(400)
  })
})
