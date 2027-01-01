import { GetCommand } from '@aws-sdk/lib-dynamodb'
import { ErrorResponseSchema } from '@family-hub/core'
import { documentKey } from '@family-hub/db'
import { describe, expect, it } from 'vitest'
import { changeUpdate, eventCreate, itemCreate, toBase64 } from '../testing/document-updates'
import { CLIENT_ID, createTestApp } from '../testing/test-app'
import { createTestDb } from '../testing/create-test-db'
import { seedTwoHouseholds } from './two-households'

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

async function seqOf(householdId: string, docId: string): Promise<number> {
  const meta = await db.client.send(
    new GetCommand({ TableName: db.tableName, Key: documentKey(householdId, docId) }),
  )
  const seq: unknown = meta.Item?.['seq']
  return typeof seq === 'number' ? seq : 0
}

describe('C1 document isolation', () => {
  it("household B never reads or extends household A's cal document", async () => {
    const mine = changeUpdate('cal', world.b.memberIds.adult ?? '', eventCreate())
    const before = await seqOf(world.a.householdId, 'cal')

    const response = await post('cal', world.b.tokens.adult, mine.update)

    expect(response.status).toBe(200)
    expect(await response.text()).not.toContain(world.a.householdId)
    expect(await seqOf(world.a.householdId, 'cal')).toBe(before)
    expect(await seqOf(world.b.householdId, 'cal')).toBe(1)
  })

  it("household B gets 404 for household A's list document id", async () => {
    const { update } = changeUpdate(world.a.listId, world.b.memberIds.adult ?? '', itemCreate())

    const response = await post(world.a.listId, world.b.tokens.adult, update)

    expect(response.status).toBe(404)
    expect(ErrorResponseSchema.parse(await response.json()).error.code).toBe('NOT_FOUND')
    expect(await seqOf(world.b.householdId, world.a.listId)).toBe(0)
    expect(await seqOf(world.a.householdId, world.a.listId)).toBe(0)
  })

  it('no token returns 401', async () => {
    const { update } = changeUpdate('cal', world.a.memberIds.adult ?? '', eventCreate())

    const response = await post('cal', undefined, update)

    expect(response.status).toBe(401)
  })
})
