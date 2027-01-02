import { toEventId, toListItemId } from '@family-hub/core'
import { buildCalendarEvent, buildListItem } from '@family-hub/core/testing'
import { describe, expect, it } from 'vitest'
import { seedTwoHouseholds } from '../isolation/two-households'
import { createTestDb } from '../testing/create-test-db'
import { itemsWithPrefix, postDoc } from '../testing/docs-request'
import { changeUpdate, toBase64 } from '../testing/document-updates'
import { newId } from '../testing/new-id'
import { createTestApp } from '../testing/test-app'

const db = await createTestDb()
const world = await seedTwoHouseholds(db)
const { app } = createTestApp(db)
const adminMember = world.a.memberIds.admin ?? ''

async function markerSorts(docId: string): Promise<string[]> {
  const items = await itemsWithPrefix(db, world.a.householdId, `ENT#${docId}#`)
  return items.flatMap((item) => {
    const sort = item && typeof item === 'object' && 'sk' in item ? item.sk : null
    return typeof sort === 'string' ? [sort] : []
  })
}

describe('F11 create existence check by marker', () => {
  it('stores one marker for a created event', async () => {
    const id = newId('evt')
    const event = buildCalendarEvent({ id: toEventId(id) })
    const { update } = changeUpdate('cal', adminMember, { kind: 'event.create', event })

    const response = await postDoc(app, 'cal', world.a.tokens.admin, { update: toBase64(update) })

    expect(response.status).toBe(200)
    expect(await markerSorts('cal')).toContain(`ENT#cal#${id}`)
  })

  it('stores one marker for a created list item', async () => {
    const id = newId('itm')
    const item = buildListItem({ id: toListItemId(id) })
    const { update } = changeUpdate(world.a.listId, adminMember, { kind: 'item.create', item })

    const response = await postDoc(app, world.a.listId, world.a.tokens.admin, {
      update: toBase64(update),
    })

    expect(response.status).toBe(200)
    expect(await markerSorts(world.a.listId)).toContain(`ENT#${world.a.listId}#${id}`)
  })
})
