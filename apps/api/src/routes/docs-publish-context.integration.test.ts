import { describe, expect, it } from 'vitest'
import { seedHousehold } from '../isolation/two-households'
import { createTestDb } from '../testing/create-test-db'
import { postDoc } from '../testing/docs-request'
import { changeUpdate, eventCreate, toBase64 } from '../testing/document-updates'
import { createTestApp } from '../testing/test-app'

const db = await createTestDb()

describe('publish context', () => {
  it('passes the request id of the append to the publisher', async () => {
    const contexts: unknown[] = []
    const { app } = createTestApp(db, {
      publishDocUpdate: (_message, context) => {
        contexts.push(context)
        return Promise.resolve()
      },
    })
    const household = await seedHousehold(db, 'context-admin')
    const { update } = changeUpdate('cal', household.memberIds.admin ?? '', eventCreate())

    const response = await postDoc(app, 'cal', household.tokens.admin, {
      update: toBase64(update),
    })

    expect(contexts).toEqual([{ requestId: response.headers.get('X-Request-Id') }])
  })
})
