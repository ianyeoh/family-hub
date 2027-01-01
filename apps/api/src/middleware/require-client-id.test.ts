import { describe, expect, it } from 'vitest'
import { Hono } from 'hono'
import type { AppEnv } from '../app-env'
import { readJson } from '../testing/read-json'
import { onError } from './error-handler'
import { requestContext } from './request-context'
import { requireClientId } from './require-client-id'

function build(): Hono<AppEnv> {
  const app = new Hono<AppEnv>()
  app.use(
    '*',
    requestContext(() => undefined, 'error'),
  )
  app.use('*', requireClientId())
  app.get('/api/health', (c) => c.text('ok'))
  app.get('/api/session', (c) => c.text('ok'))
  app.onError(onError)
  return app
}

describe('requireClientId', () => {
  it('rejects a missing X-Client-Id', async () => {
    const response = await build().request('/api/session')

    expect(response.status).toBe(400)
    const body = await readJson(response)
    expect(body).toMatchObject({
      error: { code: 'VALIDATION_FAILED', details: [{ path: 'X-Client-Id', issue: 'missing' }] },
    })
  })

  it('rejects a malformed X-Client-Id', async () => {
    const response = await build().request('/api/session', { headers: { 'X-Client-Id': 'cli_x' } })

    expect(response.status).toBe(400)
    expect(await response.json()).toMatchObject({
      error: { details: [{ path: 'X-Client-Id', issue: 'malformed' }] },
    })
  })

  it('accepts a well-formed X-Client-Id and skips public routes', async () => {
    const valid = { headers: { 'X-Client-Id': 'cli_01HZX3K8M5N7P9Q2R4S6T8V0WA' } }

    expect((await build().request('/api/session', valid)).status).toBe(200)
    expect((await build().request('/api/health')).status).toBe(200)
  })
})
