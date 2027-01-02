import { describe, expect, it } from 'vitest'
import { seedTwoHouseholds } from '../isolation/two-households'
import { createTestDb } from '../testing/create-test-db'
import { changeUpdate, eventCreate, toBase64 } from '../testing/document-updates'
import { newId } from '../testing/new-id'
import { CLIENT_ID, createTestApp } from '../testing/test-app'
import type { PublishDocUpdate } from '../realtime/doc-update-message'

const db = await createTestDb()
const world = await seedTwoHouseholds(db)
const admin = world.a.memberIds.admin ?? ''
const adminToken = world.a.tokens.admin ?? ''

async function postWith(publishDocUpdate: PublishDocUpdate): Promise<{
  response: Response
  codes: unknown[]
}> {
  const { app, logs } = createTestApp(db, { publishDocUpdate })
  const { update } = changeUpdate('cal', admin, eventCreate(newId('evt')))
  const response = await app.request('/api/docs/cal/updates', {
    method: 'POST',
    headers: {
      'X-Client-Id': CLIENT_ID,
      'Content-Type': 'application/json',
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify({ update: toBase64(update) }),
  })
  return { response, codes: logs.map((entry) => entry.code) }
}

describe('C1 publish failure handling', () => {
  it('keeps the stored write when the publisher throws synchronously', async () => {
    const { response, codes } = await postWith(() => {
      throw new Error('boom')
    })

    expect(response.status).toBe(200)
    expect(codes).toContain('REALTIME_PUBLISH_FAILED')
  })

  it('keeps the stored write when the publisher never settles', async () => {
    const { response, codes } = await postWith(() => new Promise<void>(() => undefined))

    expect(response.status).toBe(200)
    expect(codes).toContain('REALTIME_PUBLISH_FAILED')
  })
})

describe('C1 declared body size', () => {
  it('returns 413 before reading a body whose Content-Length is over the limit', async () => {
    const { app } = createTestApp(db)

    const response = await app.request('/api/docs/cal/updates', {
      method: 'POST',
      headers: {
        'X-Client-Id': CLIENT_ID,
        'Content-Type': 'application/json',
        'Content-Length': '5000000',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ update: 'AAAA' }),
    })

    expect(response.status).toBe(413)
  })
})
