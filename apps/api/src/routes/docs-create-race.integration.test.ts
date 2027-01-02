import { toEventId } from '@family-hub/core'
import { buildCalendarEvent } from '@family-hub/core/testing'
import { describe, expect, it } from 'vitest'
import { seedTwoHouseholds } from '../isolation/two-households'
import { createTestDb } from '../testing/create-test-db'
import { postDoc, seqOf } from '../testing/docs-request'
import { changeUpdate, toBase64 } from '../testing/document-updates'
import { newId } from '../testing/new-id'
import { createTestApp } from '../testing/test-app'

const RACERS = 10
const db = await createTestDb()
const world = await seedTwoHouseholds(db)
const { app } = createTestApp(db)
const adultMember = world.a.memberIds.adult ?? ''

async function postCreate(id: string): Promise<number> {
  const event = buildCalendarEvent({ id: toEventId(id) })
  const { update } = changeUpdate('cal', adultMember, { kind: 'event.create', event })
  const response = await postDoc(app, 'cal', world.a.tokens.adult, { update: toBase64(update) })
  return response.status
}

describe('C3 racing creates', () => {
  it('stores every create of a different id when they arrive together', async () => {
    const before = await seqOf(db, world.a.householdId, 'cal')

    const statuses = await Promise.all(
      Array.from({ length: RACERS }, () => postCreate(newId('evt'))),
    )

    expect(statuses).toEqual(Array.from({ length: RACERS }, () => 200))
    expect(await seqOf(db, world.a.householdId, 'cal')).toBe(before + RACERS)
  })

  it('lets exactly one of several racing creates of one id through', async () => {
    const id = newId('evt')

    const statuses = await Promise.all(Array.from({ length: RACERS }, () => postCreate(id)))

    expect(statuses.sort()).toEqual([200, ...Array.from({ length: RACERS - 1 }, () => 422)])
  })
})
