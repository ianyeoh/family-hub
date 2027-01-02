import { describe, expect, it } from 'vitest'
import { seedHousehold, seedTwoHouseholds } from '../isolation/two-households'
import { createTestDb } from '../testing/create-test-db'
import { errorOf, postDoc, seqOf as seqOfDoc } from '../testing/docs-request'
import { changeUpdate, eventCreate, itemCreate, toBase64 } from '../testing/document-updates'
import { newId } from '../testing/new-id'
import { createTestApp } from '../testing/test-app'

const db = await createTestDb()
const world = await seedTwoHouseholds(db)
const { app } = createTestApp(db)
const otherMember = world.a.memberIds.member ?? ''

async function post(
  docId: string,
  token: string | undefined,
  body: unknown,
  application = app,
): Promise<Response> {
  return await postDoc(application, docId, token, body)
}

const seqOf = (householdId: string, docId: string): Promise<number> =>
  seqOfDoc(db, householdId, docId)

describe('C1 document append API access and input', () => {
  it('returns 403 FORBIDDEN for a stored role the server does not know before reading the body', async () => {
    const response = await post('cal', world.retiredToken, 'not json')

    expect(response.status).toBe(403)
    expect((await errorOf(response)).code).toBe('FORBIDDEN')
  })

  it('returns 403 FORBIDDEN on a list for a stored role the server does not know', async () => {
    const response = await post(newId('lst'), world.retiredToken, { update: '' })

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
      const response = await post('cal', world.a.tokens.admin, body)

      expect(response.status).toBe(400)
      expect((await errorOf(response)).code).toBe('VALIDATION_FAILED')
    },
  )

  it('ignores a household id in the body', async () => {
    const household = await seedHousehold(db, 'body-admin')
    const { update } = changeUpdate('cal', household.memberIds.admin ?? '', eventCreate())

    const response = await post('cal', household.tokens.admin, {
      update: toBase64(update),
      householdId: world.b.householdId,
    })

    expect(response.status).toBe(200)
    expect(await seqOf(world.b.householdId, 'cal')).toBe(0)
    expect(await seqOf(household.householdId, 'cal')).toBe(1)
  })

  it('lets a member add an item to a list', async () => {
    const { update } = changeUpdate(world.a.listId, otherMember, itemCreate())

    const response = await post(world.a.listId, world.a.tokens.member, { update: toBase64(update) })

    expect(response.status).toBe(200)
  })
})
