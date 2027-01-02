import { GetCommand, PutCommand, QueryCommand } from '@aws-sdk/lib-dynamodb'
import {
  DocumentStateResponseSchema,
  DocumentUpdatesResponseSchema,
  ErrorResponseSchema,
} from '@family-hub/core'
import { compactDocument, documentKey, householdPartition, updateKey } from '@family-hub/db'
import { describe, expect, it } from 'vitest'
import { changeUpdate, eventCreate, itemCreate, toBase64 } from '../testing/document-updates'
import { CLIENT_ID, createTestApp } from '../testing/test-app'
import { createTestDb } from '../testing/create-test-db'
import { seedHousehold, seedTwoHouseholds } from './two-households'

const db = await createTestDb()
const world = await seedTwoHouseholds(db)
const { app } = createTestApp(db)

async function post(
  docId: string,
  token: string | undefined,
  update: Uint8Array,
): Promise<Response> {
  const headers: Record<string, string> = { 'X-Client-Id': CLIENT_ID }
  if (token !== undefined) headers['Authorization'] = `Bearer ${token}`
  return await app.request(`/api/docs/${docId}/updates`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ update: toBase64(update) }),
  })
}

async function get(path: string, token: string): Promise<Response> {
  const headers = { 'X-Client-Id': CLIENT_ID, Authorization: `Bearer ${token}` }
  return await app.request(path, { headers })
}

async function itemsOf(householdId: string, prefix?: string): Promise<unknown[]> {
  const result = await db.client.send(
    new QueryCommand({
      TableName: db.tableName,
      KeyConditionExpression:
        prefix === undefined ? 'pk = :pk' : 'pk = :pk AND begins_with(sk, :prefix)',
      ExpressionAttributeValues: {
        ':pk': householdPartition(householdId),
        ...(prefix === undefined ? {} : { ':prefix': prefix }),
      },
      ConsistentRead: true,
    }),
  )
  return result.Items ?? []
}

async function seedUpdates(householdId: string, count: number): Promise<void> {
  const numbers = Array.from({ length: count }, (_, index) => index + 1)
  await Promise.all(
    numbers.map((seq) =>
      db.client.send(
        new PutCommand({
          TableName: db.tableName,
          Item: {
            ...updateKey(householdId, 'cal', seq),
            entity: 'docUpdate',
            seq,
            update: new Uint8Array(0),
          },
        }),
      ),
    ),
  )
  await db.client.send(
    new PutCommand({
      TableName: db.tableName,
      Item: {
        ...documentKey(householdId, 'cal'),
        entity: 'docMeta',
        seq: count,
        snapshotSeq: 0,
        schemaVersion: 1,
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
    }),
  )
}

async function seqOf(householdId: string, docId: string): Promise<number> {
  const meta = await db.client.send(
    new GetCommand({ TableName: db.tableName, Key: documentKey(householdId, docId) }),
  )
  const seq: unknown = meta.Item?.['seq']
  return typeof seq === 'number' ? seq : 0
}

describe('C1 document isolation', () => {
  it("household B never reads or extends household A's cal document", async () => {
    const mine = changeUpdate('cal', world.b.memberIds.admin ?? '', eventCreate())
    const before = await seqOf(world.a.householdId, 'cal')

    const response = await post('cal', world.b.tokens.admin, mine.update)

    expect(response.status).toBe(200)
    expect(await response.text()).not.toContain(world.a.householdId)
    expect(await seqOf(world.a.householdId, 'cal')).toBe(before)
    expect(await seqOf(world.b.householdId, 'cal')).toBe(1)
  })

  it("household B gets 404 for household A's list document id", async () => {
    const { update } = changeUpdate(world.a.listId, world.b.memberIds.admin ?? '', itemCreate())

    const response = await post(world.a.listId, world.b.tokens.admin, update)

    expect(response.status).toBe(404)
    expect(ErrorResponseSchema.parse(await response.json()).error.code).toBe('NOT_FOUND')
    expect(await seqOf(world.b.householdId, world.a.listId)).toBe(0)
    expect(await seqOf(world.a.householdId, world.a.listId)).toBe(0)
  })

  it('no token returns 401', async () => {
    const { update } = changeUpdate('cal', world.a.memberIds.admin ?? '', eventCreate())

    const response = await post('cal', undefined, update)

    expect(response.status).toBe(401)
  })

  it('a compaction job for household A never reads or writes household B keys', async () => {
    const a = await seedHousehold(db, 'compact-iso-a')
    const b = await seedHousehold(db, 'compact-iso-b')
    await seedUpdates(a.householdId, 200)
    await seedUpdates(b.householdId, 200)
    const before = await itemsOf(b.householdId)

    const result = await compactDocument(
      { householdId: a.householdId, docId: 'cal' },
      { ctx: db, clock: { now: (): string => '2026-01-01T00:00:00.000Z' } },
    )

    expect(result).toEqual({ compacted: true, snapshotSeq: 200 })
    expect(await itemsOf(b.householdId)).toEqual(before)
    expect(await itemsOf(b.householdId, 'SNAP#')).toEqual([])
    expect(await itemsOf(a.householdId, 'SNAP#')).toHaveLength(1)
  })

  it("household B cannot read household A's updates by seq", async () => {
    const a = await seedHousehold(db, 'read-iso-a')
    const b = await seedHousehold(db, 'read-iso-b')
    await seedUpdates(a.householdId, 3)

    const response = await get('/api/docs/cal/updates?after=0', b.tokens.admin ?? '')

    expect(DocumentUpdatesResponseSchema.parse(await response.json())).toEqual({
      seq: 0,
      snapshotSeq: 0,
      updates: [],
    })
  })

  it("household B cannot read household A's snapshot", async () => {
    const a = await seedHousehold(db, 'snap-iso-a')
    const b = await seedHousehold(db, 'snap-iso-b')
    await seedUpdates(a.householdId, 200)
    await compactDocument(
      { householdId: a.householdId, docId: 'cal' },
      { ctx: db, clock: { now: (): string => '2026-01-01T00:00:00.000Z' } },
    )

    const own = await get('/api/docs/cal', a.tokens.admin ?? '')
    const other = await get('/api/docs/cal', b.tokens.admin ?? '')

    expect(DocumentStateResponseSchema.parse(await own.json()).snapshotSeq).toBe(200)
    expect(DocumentStateResponseSchema.parse(await other.json())).toMatchObject({
      seq: 0,
      snapshot: null,
    })
  })

  it('a stored role the server does not know cannot append', async () => {
    const token = world.retiredToken
    const { update } = changeUpdate('cal', world.a.memberIds.admin ?? '', eventCreate())

    const read = await get('/api/docs/cal', token)
    const write = await post('cal', token, update)

    expect(read.status).toBe(403)
    expect(write.status).toBe(403)
  })
})
