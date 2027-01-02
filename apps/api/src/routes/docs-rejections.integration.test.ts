import { buildCalendarEvent } from '@family-hub/core/testing'
import { describe, expect, it } from 'vitest'
import { seedHousehold, seedTwoHouseholds } from '../isolation/two-households'
import { createTestDb } from '../testing/create-test-db'
import {
  errorOf,
  itemsWithPrefix as itemsWithPrefixOf,
  postDoc,
  seqOf as seqOfDoc,
} from '../testing/docs-request'
import {
  changeUpdate,
  eventCreate,
  itemCreate,
  openDocument,
  toBase64,
} from '../testing/document-updates'
import { newId } from '../testing/new-id'
import { createTestApp } from '../testing/test-app'

const db = await createTestDb()
const world = await seedTwoHouseholds(db)
const { app } = createTestApp(db)
const adultMember = world.a.memberIds.adult ?? ''
const childMember = world.a.memberIds.child ?? ''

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

describe('C1 document append API rejections', () => {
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
    const member = household.memberIds.adult ?? ''
    const statuses: number[] = []

    for (let count = 0; count < 121; count += 1) {
      const { update } = changeUpdate('cal', member, eventCreate(newId('evt')))
      statuses.push(
        (await post('cal', household.tokens.adult, { update: toBase64(update) })).status,
      )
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
})
