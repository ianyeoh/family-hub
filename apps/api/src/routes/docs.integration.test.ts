import { GetCommand } from '@aws-sdk/lib-dynamodb'
import { AppendUpdateResponseSchema } from '@family-hub/core'
import { buildCalendarEvent } from '@family-hub/core/testing'
import { updateKey } from '@family-hub/db'
import { describe, expect, it } from 'vitest'
import { seedHousehold, seedTwoHouseholds } from '../isolation/two-households'
import { createTestDb } from '../testing/create-test-db'
import {
  itemsWithPrefix as itemsWithPrefixOf,
  postDoc,
  seqOf as seqOfDoc,
} from '../testing/docs-request'
import { changeUpdate, eventCreate, itemCreate, toBase64 } from '../testing/document-updates'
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
const adminMember = world.a.memberIds.admin ?? ''

async function post(
  docId: string,
  token: string | undefined,
  body: unknown,
  application = app,
): Promise<Response> {
  return await postDoc(application, docId, token, body)
}

const itemsWithPrefix = (householdId: string, prefix: string): Promise<unknown[]> =>
  itemsWithPrefixOf(db, householdId, prefix)
const seqOf = (householdId: string, docId: string): Promise<number> =>
  seqOfDoc(db, householdId, docId)

describe('C1 document append API', () => {
  it('returns the new seq for a valid update', async () => {
    const household = await seedHousehold(db, 'seq-admin')
    const { update } = changeUpdate('cal', household.memberIds.admin ?? '', eventCreate())

    const response = await post('cal', household.tokens.admin, { update: toBase64(update) })

    expect(response.status).toBe(200)
    expect(AppendUpdateResponseSchema.parse(await readJson(response))).toEqual({
      seq: 1,
      openItemCount: null,
    })
  })

  it('stores the update under the verified household and the client id header', async () => {
    const household = await seedHousehold(db, 'store-admin')
    const { update } = changeUpdate('cal', household.memberIds.admin ?? '', eventCreate())

    const response = await post('cal', household.tokens.admin, { update: toBase64(update) })

    expect(response.status).toBe(200)
    const stored = await db.client.send(
      new GetCommand({ TableName: db.tableName, Key: updateKey(household.householdId, 'cal', 1) }),
    )
    expect(stored.Item).toMatchObject({
      by: household.memberIds.admin,
      clientId: CLIENT_ID,
      at: '2026-01-01T00:00:00.000Z',
    })
    expect(stored.Item?.['update']).toEqual(update)
  })

  it('stores the index ranges of the new values in the same transaction', async () => {
    const household = await seedHousehold(db, 'ranges-admin')
    const { update } = changeUpdate('cal', household.memberIds.admin ?? '', eventCreate())

    await post('cal', household.tokens.admin, { update: toBase64(update) })

    expect((await itemsWithPrefix(household.householdId, 'YR#cal#')).length).toBeGreaterThan(0)
    expect(await seqOf(household.householdId, 'cal')).toBe(1)
  })

  it('lets a later edit of a stored event pass by its index ranges', async () => {
    const household = await seedHousehold(db, 'edit-admin')
    const memberId = household.memberIds.admin ?? ''
    const created = changeUpdate('cal', memberId, eventCreate())
    await post('cal', household.tokens.admin, { update: toBase64(created.update) })
    const edit = created.document.applyLocalChange({
      kind: 'event.edit',
      eventId: buildCalendarEvent().id,
      fields: { title: 'Dentist' },
    })

    const response = await post('cal', household.tokens.admin, { update: toBase64(edit) })

    expect(response.status).toBe(200)
    expect(await seqOf(household.householdId, 'cal')).toBe(2)
  })

  it('creates the DOC meta on the first update of a list whose LIST item exists', async () => {
    const household = await seedHousehold(db, 'list-admin')
    const { update } = changeUpdate(household.listId, household.memberIds.admin ?? '', itemCreate())

    const response = await post(household.listId, household.tokens.admin, {
      update: toBase64(update),
    })

    expect(response.status).toBe(200)
    expect(await seqOf(household.householdId, household.listId)).toBe(1)
  })

  it('publishes doc.update with the stored seq and the sender', async () => {
    const household = await seedHousehold(db, 'publish-admin')
    const { update } = changeUpdate('cal', household.memberIds.admin ?? '', eventCreate())

    await post('cal', household.tokens.admin, { update: toBase64(update) })

    expect(published.at(-1)).toEqual({
      householdId: household.householdId,
      docId: 'cal',
      seq: 1,
      update: toBase64(update),
      byMemberId: household.memberIds.admin,
      clientId: CLIENT_ID,
    })
  })

  it('still returns 200 when the publish fails', async () => {
    const failing = createTestApp(db, {
      publishDocUpdate: () => Promise.reject(new Error('appsync down')),
    })
    const household = await seedHousehold(db, 'failing-admin')
    const { update } = changeUpdate('cal', household.memberIds.admin ?? '', eventCreate())

    const response = await post(
      'cal',
      household.tokens.admin,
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
    const { update } = changeUpdate('cal', adminMember, eventCreate())

    await post('cal', world.a.tokens.admin, { update: toBase64(update) })

    expect(JSON.stringify(logs)).not.toContain(toBase64(update))
  })
})
