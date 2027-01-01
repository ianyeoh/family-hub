import { GetCommand, QueryCommand } from '@aws-sdk/lib-dynamodb'
import { AppendUpdateResponseSchema, ErrorResponseSchema } from '@family-hub/core'
import { buildCalendarEvent } from '@family-hub/core/testing'
import { documentKey, householdPartition, updateKey } from '@family-hub/db'
import { describe, expect, it } from 'vitest'
import { seedHousehold, seedTwoHouseholds } from '../isolation/two-households'
import { createTestDb } from '../testing/create-test-db'
import {
  changeUpdate,
  eventCreate,
  itemCreate,
  openDocument,
  toBase64,
} from '../testing/document-updates'
import { newId } from '../testing/new-id'
import { readJson } from '../testing/read-json'
import { CLIENT_ID, createTestApp } from '../testing/test-app'
import type { DocUpdateMessage } from '../realtime/doc-update-message'

const db = await createTestDb()
const world = await seedTwoHouseholds(db)
const published: DocUpdateMessage[] = []
const { app, logs } = createTestApp(db, {
  publishDocUpdate: (message) => {
    published.push(message)
    return Promise.resolve()
  },
})
const adultMember = world.a.memberIds.adult ?? ''
const childMember = world.a.memberIds.child ?? ''

async function post(
  docId: string,
  token: string | undefined,
  body: unknown,
  application = app,
): Promise<Response> {
  const headers: Record<string, string> = {
    'X-Client-Id': CLIENT_ID,
    'Content-Type': 'application/json',
  }
  if (token !== undefined) headers['Authorization'] = `Bearer ${token}`
  return await application.request(`/api/docs/${docId}/updates`, {
    method: 'POST',
    headers,
    body: typeof body === 'string' ? body : JSON.stringify(body),
  })
}

async function itemsWithPrefix(householdId: string, prefix: string): Promise<unknown[]> {
  const result = await db.client.send(
    new QueryCommand({
      TableName: db.tableName,
      KeyConditionExpression: 'pk = :pk AND begins_with(sk, :prefix)',
      ExpressionAttributeValues: { ':pk': householdPartition(householdId), ':prefix': prefix },
    }),
  )
  return result.Items ?? []
}

async function seqOf(householdId: string, docId: string): Promise<number> {
  const meta = await db.client.send(
    new GetCommand({ TableName: db.tableName, Key: documentKey(householdId, docId) }),
  )
  const seq: unknown = meta.Item?.['seq']
  return typeof seq === 'number' ? seq : 0
}

async function errorOf(response: Response): Promise<{ code: string; details: unknown }> {
  const parsed = ErrorResponseSchema.parse(await readJson(response))
  return { code: parsed.error.code, details: parsed.error.details }
}

describe('C1 document append API', () => {
  it('returns the new seq for a valid update', async () => {
    const household = await seedHousehold(db, 'seq-adult')
    const { update } = changeUpdate('cal', household.memberIds.adult ?? '', eventCreate())

    const response = await post('cal', household.tokens.adult, { update: toBase64(update) })

    expect(response.status).toBe(200)
    expect(AppendUpdateResponseSchema.parse(await readJson(response))).toEqual({
      seq: 1,
      openItemCount: null,
    })
  })

  it('stores the update under the verified household and the client id header', async () => {
    const household = await seedHousehold(db, 'store-adult')
    const { update } = changeUpdate('cal', household.memberIds.adult ?? '', eventCreate())

    const response = await post('cal', household.tokens.adult, { update: toBase64(update) })

    expect(response.status).toBe(200)
    const stored = await db.client.send(
      new GetCommand({ TableName: db.tableName, Key: updateKey(household.householdId, 'cal', 1) }),
    )
    expect(stored.Item).toMatchObject({
      by: household.memberIds.adult,
      clientId: CLIENT_ID,
      at: '2026-01-01T00:00:00.000Z',
    })
    expect(stored.Item?.['update']).toEqual(update)
  })

  it('stores the index ranges of the new values in the same transaction', async () => {
    const household = await seedHousehold(db, 'ranges-adult')
    const { update } = changeUpdate('cal', household.memberIds.adult ?? '', eventCreate())

    await post('cal', household.tokens.adult, { update: toBase64(update) })

    expect((await itemsWithPrefix(household.householdId, 'YR#cal#')).length).toBeGreaterThan(0)
    expect(await seqOf(household.householdId, 'cal')).toBe(1)
  })

  it('lets a later edit of a stored event pass by its index ranges', async () => {
    const household = await seedHousehold(db, 'edit-adult')
    const memberId = household.memberIds.adult ?? ''
    const created = changeUpdate('cal', memberId, eventCreate())
    await post('cal', household.tokens.adult, { update: toBase64(created.update) })
    const edit = created.document.applyLocalChange({
      kind: 'event.edit',
      eventId: buildCalendarEvent().id,
      fields: { title: 'Dentist' },
    })

    const response = await post('cal', household.tokens.adult, { update: toBase64(edit) })

    expect(response.status).toBe(200)
    expect(await seqOf(household.householdId, 'cal')).toBe(2)
  })

  it('returns 422 DOCUMENT_UPDATE_REJECTED and stores nothing when the rule check fails', async () => {
    const created = changeUpdate('cal', adultMember, eventCreate())
    await post('cal', world.a.tokens.adult, { update: toBase64(created.update) })
    const before = await seqOf(world.a.householdId, 'cal')
    const childCopy = openDocument('cal', childMember, created.document.encodeState())
    const edit = childCopy.applyLocalChange({
      kind: 'event.edit',
      eventId: buildCalendarEvent().id,
      fields: { title: 'Mine now' },
    })

    const response = await post('cal', world.a.tokens.child, { update: toBase64(edit) })

    expect(response.status).toBe(422)
    expect(await errorOf(response)).toEqual({
      code: 'DOCUMENT_UPDATE_REJECTED',
      details: { reason: 'not_permitted' },
    })
    expect(await seqOf(world.a.householdId, 'cal')).toBe(before)
    expect(await itemsWithPrefix(world.a.householdId, 'UPD#cal#')).toHaveLength(before)
  })

  it('refuses an update whose origin has no index range and stores nothing', async () => {
    const household = await seedHousehold(db, 'orphan-adult')
    const memberId = household.memberIds.adult ?? ''
    const unsent = changeUpdate('cal', memberId, eventCreate())
    const edit = unsent.document.applyLocalChange({
      kind: 'event.edit',
      eventId: buildCalendarEvent().id,
      fields: { title: 'Lost' },
    })

    const response = await post('cal', household.tokens.adult, { update: toBase64(edit) })

    expect(response.status).toBe(422)
    expect(await errorOf(response)).toMatchObject({
      code: 'DOCUMENT_UPDATE_REJECTED',
      details: { reason: 'unknown_origin' },
    })
    expect(await itemsWithPrefix(household.householdId, 'UPD#')).toEqual([])
    expect(await itemsWithPrefix(household.householdId, 'YR#')).toEqual([])
    expect(await seqOf(household.householdId, 'cal')).toBe(0)
  })

  it('returns 422 when the bytes are not a Yjs update', async () => {
    const response = await post('cal', world.a.tokens.adult, {
      update: toBase64(Uint8Array.of(255, 1, 2)),
    })

    expect(response.status).toBe(422)
    expect(await errorOf(response)).toMatchObject({ details: { reason: 'invalid_document' } })
  })

  it('returns 422 when a list update is sent to the calendar document', async () => {
    const { update } = changeUpdate(world.a.listId, adultMember, itemCreate())

    const response = await post('cal', world.a.tokens.adult, { update: toBase64(update) })

    expect(response.status).toBe(422)
    expect(await errorOf(response)).toMatchObject({ details: { reason: 'invalid_document' } })
  })

  it('returns 422 when a calendar update is sent to a list document', async () => {
    const { update } = changeUpdate('cal', adultMember, eventCreate())

    const response = await post(world.a.listId, world.a.tokens.adult, { update: toBase64(update) })

    expect(response.status).toBe(422)
    expect(await errorOf(response)).toMatchObject({ details: { reason: 'invalid_document' } })
  })

  it('returns 413 DOCUMENT_TOO_LARGE for an update over 256 KB', async () => {
    const before = await seqOf(world.a.householdId, 'cal')

    const response = await post('cal', world.a.tokens.adult, {
      update: toBase64(new Uint8Array(262_145)),
    })

    expect(response.status).toBe(413)
    expect((await errorOf(response)).code).toBe('DOCUMENT_TOO_LARGE')
    expect(await seqOf(world.a.householdId, 'cal')).toBe(before)
  })

  it('returns 413 for a request body longer than the largest allowed update', async () => {
    const response = await post('cal', world.a.tokens.adult, { update: 'A'.repeat(400_000) })

    expect(response.status).toBe(413)
  })

  it('returns 429 RATE_LIMITED on the 121st update in one minute', async () => {
    const household = await seedHousehold(db, 'rate-adult')
    const { update } = changeUpdate('cal', household.memberIds.adult ?? '', eventCreate())
    const body = { update: toBase64(update) }
    const statuses: number[] = []

    for (let count = 0; count < 121; count += 1) {
      statuses.push((await post('cal', household.tokens.adult, body)).status)
    }

    expect(statuses.slice(0, 120).every((status) => status === 200)).toBe(true)
    expect(statuses[120]).toBe(429)
    expect(await seqOf(household.householdId, 'cal')).toBe(120)
  })

  it('returns 404 NOT_FOUND and stores nothing for a list id with no LIST item in the household', async () => {
    const listId = newId('lst')
    const { update } = changeUpdate(listId, adultMember, itemCreate())

    const response = await post(listId, world.a.tokens.adult, { update: toBase64(update) })

    expect(response.status).toBe(404)
    expect((await errorOf(response)).code).toBe('NOT_FOUND')
    expect(await itemsWithPrefix(world.a.householdId, `UPD#${listId}`)).toEqual([])
    expect(await itemsWithPrefix(world.a.householdId, `DOC#${listId}`)).toEqual([])
  })

  it.each(['events', 'lst_short', 'cal2'])('returns 404 for the document id %s', async (docId) => {
    const response = await post(docId, world.a.tokens.adult, { update: '' })

    expect(response.status).toBe(404)
  })

  it('returns 403 FORBIDDEN for a principal with no calendar permission before reading the body', async () => {
    const response = await post('cal', world.a.tokens.guest, 'not json')

    expect(response.status).toBe(403)
    expect((await errorOf(response)).code).toBe('FORBIDDEN')
  })

  it('returns 403 FORBIDDEN on a list for a principal without list:edit', async () => {
    const response = await post(newId('lst'), world.a.tokens.guest, { update: '' })

    expect(response.status).toBe(403)
  })

  it('returns 403 FORBIDDEN for a login with no household', async () => {
    const response = await post('cal', world.nobodyToken, { update: '' })

    expect(response.status).toBe(403)
  })

  it('returns 401 without a token', async () => {
    const response = await post('cal', undefined, { update: '' })

    expect(response.status).toBe(401)
  })

  it.each(['not json', '{}', '{"update": 5}', '{"update": "%%%"}'])(
    'returns 400 VALIDATION_FAILED for the body %s',
    async (body) => {
      const response = await post('cal', world.a.tokens.adult, body)

      expect(response.status).toBe(400)
      expect((await errorOf(response)).code).toBe('VALIDATION_FAILED')
    },
  )

  it('ignores a household id in the body', async () => {
    const household = await seedHousehold(db, 'body-adult')
    const { update } = changeUpdate('cal', household.memberIds.adult ?? '', eventCreate())

    const response = await post('cal', household.tokens.adult, {
      update: toBase64(update),
      householdId: world.b.householdId,
    })

    expect(response.status).toBe(200)
    expect(await seqOf(world.b.householdId, 'cal')).toBe(0)
    expect(await seqOf(household.householdId, 'cal')).toBe(1)
  })

  it('creates the DOC meta on the first update of a list whose LIST item exists', async () => {
    const household = await seedHousehold(db, 'list-adult')
    const { update } = changeUpdate(household.listId, household.memberIds.adult ?? '', itemCreate())

    const response = await post(household.listId, household.tokens.adult, {
      update: toBase64(update),
    })

    expect(response.status).toBe(200)
    expect(await seqOf(household.householdId, household.listId)).toBe(1)
  })

  it('lets a child add an item to a list', async () => {
    const { update } = changeUpdate(world.a.listId, childMember, itemCreate())

    const response = await post(world.a.listId, world.a.tokens.child, { update: toBase64(update) })

    expect(response.status).toBe(200)
  })

  it('publishes doc.update with the stored seq and the sender', async () => {
    const household = await seedHousehold(db, 'publish-adult')
    const { update } = changeUpdate('cal', household.memberIds.adult ?? '', eventCreate())

    await post('cal', household.tokens.adult, { update: toBase64(update) })

    expect(published.at(-1)).toEqual({
      householdId: household.householdId,
      docId: 'cal',
      seq: 1,
      update: toBase64(update),
      byMemberId: household.memberIds.adult,
      clientId: CLIENT_ID,
    })
  })

  it('still returns 200 when the publish fails', async () => {
    const failing = createTestApp(db, {
      publishDocUpdate: () => Promise.reject(new Error('appsync down')),
    })
    const household = await seedHousehold(db, 'failing-adult')
    const { update } = changeUpdate('cal', household.memberIds.adult ?? '', eventCreate())

    const response = await post(
      'cal',
      household.tokens.adult,
      { update: toBase64(update) },
      failing.app,
    )

    expect(response.status).toBe(200)
    expect(await seqOf(household.householdId, 'cal')).toBe(1)
    expect(failing.logs).toContainEqual(
      expect.objectContaining({ level: 'warn', code: 'REALTIME_PUBLISH_FAILED' }),
    )
    expect(JSON.stringify(failing.logs)).not.toContain(toBase64(update))
  })

  it('does not log update bytes', async () => {
    const { update } = changeUpdate('cal', adultMember, eventCreate())

    await post('cal', world.a.tokens.adult, { update: toBase64(update) })

    expect(JSON.stringify(logs)).not.toContain(toBase64(update))
  })
})
