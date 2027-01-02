import { TransactionCanceledException } from '@aws-sdk/client-dynamodb'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { seedTwoHouseholds } from '../isolation/two-households'
import { createTestDb } from '../testing/create-test-db'
import { postDoc } from '../testing/docs-request'
import { changeUpdate, eventCreate, toBase64 } from '../testing/document-updates'
import { newId } from '../testing/new-id'
import { createTestApp } from '../testing/test-app'

const db = await createTestDb()
const world = await seedTwoHouseholds(db)
const admin = world.a.memberIds.admin ?? ''
const MIDDLEWARE_NAME = 'movingSequence'
const ATTEMPT_COST_MS = 2000

function alwaysLoseTheSequenceRace(): { attempts: () => number } {
  let attempts = 0
  db.client.middlewareStack.add(
    (next, context) =>
      async (args): ReturnType<typeof next> => {
        if (context.commandName !== 'TransactWriteItemsCommand') return await next(args)
        attempts += 1
        throw new TransactionCanceledException({
          message: 'canceled',
          $metadata: {},
          CancellationReasons: [{ Code: 'ConditionalCheckFailed' }, { Code: 'None' }],
        })
      },
    { step: 'initialize', name: MIDDLEWARE_NAME },
  )
  return { attempts: () => attempts }
}

describe('F256 create retries inside the request budget', () => {
  afterEach(() => {
    db.client.middlewareStack.remove(MIDDLEWARE_NAME)
    vi.restoreAllMocks()
  })

  it('answers 409 after a few slow attempts when the sequence keeps moving', async () => {
    let now = 0
    vi.spyOn(performance, 'now').mockImplementation(() => {
      now += ATTEMPT_COST_MS
      return now
    })
    const race = alwaysLoseTheSequenceRace()
    const { app } = createTestApp(db)
    const { update } = changeUpdate('cal', admin, eventCreate(newId('evt')))

    const response = await postDoc(app, 'cal', world.a.tokens.admin, { update: toBase64(update) })

    expect(response.status).toBe(409)
    expect(race.attempts()).toBeLessThanOrEqual(4)
  })
})
