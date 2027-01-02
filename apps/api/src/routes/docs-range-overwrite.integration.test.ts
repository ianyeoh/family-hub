import { GetCommand, QueryCommand } from '@aws-sdk/lib-dynamodb'
import { ErrorResponseSchema, toEventId } from '@family-hub/core'
import { buildCalendarEvent } from '@family-hub/core/testing'
import { documentKey, householdPartition } from '@family-hub/db'
import { describe, expect, it } from 'vitest'
import { seedTwoHouseholds } from '../isolation/two-households'
import { createTestDb } from '../testing/create-test-db'
import { openDocument, toBase64 } from '../testing/document-updates'
import { newId } from '../testing/new-id'
import { readJson } from '../testing/read-json'
import { CLIENT_ID, createTestApp } from '../testing/test-app'

const db = await createTestDb()
const world = await seedTwoHouseholds(db)
const { app } = createTestApp(db)
const SHARED_CLIENT = newId('cli')

async function post(token: string | undefined, update: Uint8Array): Promise<Response> {
  return await app.request('/api/docs/cal/updates', {
    method: 'POST',
    headers: {
      'X-Client-Id': CLIENT_ID,
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token ?? ''}`,
    },
    body: JSON.stringify({ update: toBase64(update) }),
  })
}

async function ownersOf(householdId: string): Promise<unknown[]> {
  const result = await db.client.send(
    new QueryCommand({
      TableName: db.tableName,
      KeyConditionExpression: 'pk = :pk AND begins_with(sk, :prefix)',
      ExpressionAttributeValues: { ':pk': householdPartition(householdId), ':prefix': 'YR#cal#' },
    }),
  )
  const owners = (result.Items ?? []).map((item): unknown => item['owner'])
  return [...new Set(owners)]
}

async function seqOf(householdId: string): Promise<unknown> {
  const meta = await db.client.send(
    new GetCommand({ TableName: db.tableName, Key: documentKey(householdId, 'cal') }),
  )
  return meta.Item?.['seq']
}

describe('C1 range overwrite', () => {
  it('rejects a member create that reuses the client and clock of an admin range', async () => {
    const household = world.a
    const adminId = household.memberIds.admin ?? ''
    const memberId = household.memberIds.member ?? ''
    const adminDoc = openDocument('cal', adminId, undefined, SHARED_CLIENT)
    const created = adminDoc.applyLocalChange({
      kind: 'event.create',
      event: buildCalendarEvent({ id: toEventId(newId('evt')) }),
    })
    await post(household.tokens.admin, created)
    const before = await seqOf(household.householdId)
    const childEvent = buildCalendarEvent({ id: toEventId(newId('evt')) })
    const memberDoc = openDocument('cal', memberId, undefined, SHARED_CLIENT)
    const takeover = memberDoc.applyLocalChange({ kind: 'event.create', event: childEvent })

    const response = await post(household.tokens.member, takeover)

    expect(response.status).toBe(422)
    expect(ErrorResponseSchema.parse(await readJson(response)).error.code).toBe(
      'DOCUMENT_UPDATE_REJECTED',
    )
    expect(await seqOf(household.householdId)).toBe(before)
    expect(await ownersOf(household.householdId)).not.toContain(memberId)
  })
})
