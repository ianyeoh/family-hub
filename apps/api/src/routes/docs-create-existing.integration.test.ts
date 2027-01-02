import { toEventId, toListItemId } from '@family-hub/core'
import { buildCalendarEvent, buildListItem } from '@family-hub/core/testing'
import { describe, expect, it } from 'vitest'
import { seedTwoHouseholds } from '../isolation/two-households'
import { createTestDb } from '../testing/create-test-db'
import { errorOf, itemsWithPrefix, postDoc, seqOf } from '../testing/docs-request'
import { changeUpdate, openDocument, toBase64 } from '../testing/document-updates'
import { newId } from '../testing/new-id'
import { createTestApp } from '../testing/test-app'

const db = await createTestDb()
const world = await seedTwoHouseholds(db)
const { app } = createTestApp(db)
const adultMember = world.a.memberIds.adult ?? ''
const otherAdult = world.b.memberIds.adult ?? ''

function createOf(memberId: string, id: string): Uint8Array {
  const event = buildCalendarEvent({ id: toEventId(id) })
  return changeUpdate('cal', memberId, { kind: 'event.create', event }).update
}

async function send(token: string | undefined, update: Uint8Array): Promise<Response> {
  return await postDoc(app, 'cal', token, { update: toBase64(update) })
}

describe('C3 create over an existing id', () => {
  it('refuses a second create of the same id and stores nothing', async () => {
    const id = newId('evt')
    expect((await send(world.a.tokens.adult, createOf(adultMember, id))).status).toBe(200)
    const before = await seqOf(db, world.a.householdId, 'cal')

    const response = await send(world.a.tokens.adult, createOf(adultMember, id))

    expect(response.status).toBe(422)
    expect(await errorOf(response)).toEqual({
      code: 'DOCUMENT_UPDATE_REJECTED',
      details: { reason: 'not_permitted' },
    })
    expect(await seqOf(db, world.a.householdId, 'cal')).toBe(before)
    expect(await itemsWithPrefix(db, world.a.householdId, 'UPD#cal#')).toHaveLength(before)
  })

  it('refuses a create over the id of a deleted event', async () => {
    const id = newId('evt')
    const created = changeUpdate('cal', adultMember, {
      kind: 'event.create',
      event: buildCalendarEvent({ id: toEventId(id) }),
    })
    await send(world.a.tokens.adult, created.update)
    const removal = created.document.applyLocalChange({
      kind: 'event.delete',
      eventId: toEventId(id),
    })
    expect((await send(world.a.tokens.adult, removal)).status).toBe(200)

    const response = await send(world.a.tokens.adult, createOf(adultMember, id))

    expect(response.status).toBe(422)
  })

  it('reads only the caller household document', async () => {
    const id = newId('evt')
    await send(world.a.tokens.adult, createOf(adultMember, id))

    const response = await send(world.b.tokens.adult, createOf(otherAdult, id))

    expect(response.status).toBe(200)
  })

  it('accepts a create with a new id next to existing events', async () => {
    await send(world.a.tokens.adult, createOf(adultMember, newId('evt')))

    const response = await send(world.a.tokens.adult, createOf(adultMember, newId('evt')))

    expect(response.status).toBe(200)
  })

  it('accepts an edit of an existing event', async () => {
    const id = newId('evt')
    const created = changeUpdate('cal', adultMember, {
      kind: 'event.create',
      event: buildCalendarEvent({ id: toEventId(id) }),
    })
    await send(world.a.tokens.adult, created.update)
    const edit = openDocument('cal', adultMember, created.document.encodeState()).applyLocalChange({
      kind: 'event.edit',
      eventId: toEventId(id),
      fields: { title: 'Renamed' },
    })

    expect((await send(world.a.tokens.adult, edit)).status).toBe(200)
  })

  describe('on a list', () => {
    const listId = world.a.listId

    function itemCreateOf(id: string): Uint8Array {
      const item = buildListItem({ id: toListItemId(id) })
      return changeUpdate(listId, adultMember, { kind: 'item.create', item }).update
    }

    function sendItem(update: Uint8Array): Promise<Response> {
      return postDoc(app, listId, world.a.tokens.adult, { update: toBase64(update) })
    }

    it('refuses a second create of the same item id and stores nothing', async () => {
      const id = newId('itm')
      expect((await sendItem(itemCreateOf(id))).status).toBe(200)
      const before = await seqOf(db, world.a.householdId, listId)

      const response = await sendItem(itemCreateOf(id))

      expect(response.status).toBe(422)
      expect(await errorOf(response)).toEqual({
        code: 'DOCUMENT_UPDATE_REJECTED',
        details: { reason: 'not_permitted' },
      })
      expect(await seqOf(db, world.a.householdId, listId)).toBe(before)
    })

    it('refuses a create over the id of a deleted item', async () => {
      const id = newId('itm')
      const item = buildListItem({ id: toListItemId(id) })
      const created = changeUpdate(listId, adultMember, { kind: 'item.create', item })
      await sendItem(created.update)
      const removal = created.document.applyLocalChange({
        kind: 'item.delete',
        itemId: toListItemId(id),
      })
      expect((await sendItem(removal)).status).toBe(200)

      const response = await sendItem(itemCreateOf(id))

      expect(response.status).toBe(422)
    })
  })
})
