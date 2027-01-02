import { ErrorResponseSchema } from '@family-hub/core'
import type { DbContext } from '@family-hub/db'
import { afterEach, describe, expect, it } from 'vitest'
import { seedTwoHouseholds } from '../isolation/two-households'
import { createTestDb } from '../testing/create-test-db'
import { postDoc, seqOf } from '../testing/docs-request'
import { changeUpdate, eventCreate, toBase64 } from '../testing/document-updates'
import { newId } from '../testing/new-id'
import { createTestApp } from '../testing/test-app'

const db = await createTestDb()
const world = await seedTwoHouseholds(db)
const admin = world.a.memberIds.admin ?? ''
const token = world.a.tokens.admin ?? ''
const MIDDLEWARE_NAME = 'failTransactWrites'

function failTransactWrites(context: DbContext, errorName: string, times: number): void {
  let remaining = times
  context.client.middlewareStack.add(
    (next, middlewareContext) =>
      async (args): ReturnType<typeof next> => {
        if (middlewareContext.commandName === 'TransactWriteItemsCommand' && remaining > 0) {
          remaining -= 1
          const error = new Error('simulated')
          error.name = errorName
          throw error
        }
        return await next(args)
      },
    { step: 'initialize', name: MIDDLEWARE_NAME },
  )
}

async function createEvent(app: ReturnType<typeof createTestApp>['app']): Promise<Response> {
  const { update } = changeUpdate('cal', admin, eventCreate(newId('evt')))
  return await postDoc(app, 'cal', token, { update: toBase64(update) })
}

describe('F346 document append when the store fails briefly', () => {
  afterEach(() => {
    db.client.middlewareStack.remove(MIDDLEWARE_NAME)
  })

  it('stores the update when a transaction in progress clears on a retry', async () => {
    const { app, logs } = createTestApp(db)
    const before = await seqOf(db, world.a.householdId, 'cal')
    failTransactWrites(db, 'TransactionInProgressException', 2)

    const response = await createEvent(app)

    expect(response.status).toBe(200)
    expect(await seqOf(db, world.a.householdId, 'cal')).toBe(before + 1)
    expect(logs.map((entry) => entry.level)).toEqual(['info'])
  })

  it('stores the update when throttling clears on a retry', async () => {
    const { app } = createTestApp(db)
    const before = await seqOf(db, world.a.householdId, 'cal')
    failTransactWrites(db, 'ThrottlingException', 1)

    const response = await createEvent(app)

    expect(response.status).toBe(200)
    expect(await seqOf(db, world.a.householdId, 'cal')).toBe(before + 1)
  })

  it('answers 503 service unavailable and stores nothing when the store keeps failing', async () => {
    const { app } = createTestApp(db)
    const before = await seqOf(db, world.a.householdId, 'cal')
    failTransactWrites(db, 'ThrottlingException', 100)

    const response = await createEvent(app)

    expect(response.status).toBe(503)
    expect(ErrorResponseSchema.parse(await response.json()).error.code).toBe('SERVICE_UNAVAILABLE')
    expect(response.headers.get('Retry-After')).toBe('1')
    expect(await seqOf(db, world.a.householdId, 'cal')).toBe(before)
  })

  it('logs the error name, the operation and the document id when the store keeps failing', async () => {
    const { app, logs } = createTestApp(db)
    failTransactWrites(db, 'TransactionInProgressException', 100)

    await createEvent(app)

    expect(logs).toHaveLength(1)
    expect(logs[0]).toMatchObject({
      level: 'error',
      code: 'SERVICE_UNAVAILABLE',
      cause: 'TransactionInProgressException: retries exhausted',
      operation: 'appendCheckedUpdate',
      docId: 'cal',
    })
  })
})

describe('F346 unexpected failure log line', () => {
  afterEach(() => {
    db.client.middlewareStack.remove(MIDDLEWARE_NAME)
  })

  it('carries the stack frames and the document id of an unexpected store error', async () => {
    const { app, logs } = createTestApp(db)
    failTransactWrites(db, 'ValidationException', 1)

    const response = await createEvent(app)

    expect(response.status).toBe(500)
    expect(logs[0]).toMatchObject({
      code: 'INTERNAL',
      cause: 'ValidationException: unexpected failure',
      docId: 'cal',
    })
    expect(logs[0]?.stack).toMatch(/^at /)
    expect(logs[0]?.stack).not.toContain('simulated')
  })
})
