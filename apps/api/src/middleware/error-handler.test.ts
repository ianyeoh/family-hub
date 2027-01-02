import { AppError } from '@family-hub/core'
import { Hono } from 'hono'
import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import type { AppEnv } from '../app-env'
import { readJson } from '../testing/read-json'
import { onError } from './error-handler'
import { requestContext, type LogEntry } from './request-context'

function build(logs: LogEntry[] = []): Hono<AppEnv> {
  const app = new Hono<AppEnv>()
  app.use(
    '*',
    requestContext((entry) => logs.push(entry), 'info'),
  )
  app.get('/app-error', () => {
    throw new AppError('HOUSEHOLD_EXISTS', { userId: 'x' })
  })
  app.get('/zod', (c) => c.json(z.object({ name: z.string() }).parse({})))
  app.get('/unknown', () => {
    throw new Error('database password is hunter2')
  })
  app.post('/body', async (c) => c.json(await c.req.json()))
  app.get('/fine', (c) => c.text('ok'))
  app.onError(onError)
  return app
}

describe('error handler', () => {
  it('returns the contract error body with a request id', async () => {
    const response = await build().request('/app-error')
    const body = await readJson(response)

    expect(response.status).toBe(409)
    expect(body).toEqual({
      error: {
        code: 'HOUSEHOLD_EXISTS',
        message: 'You already belong to a household.',
        requestId: response.headers.get('X-Request-Id'),
        details: { userId: 'x' },
      },
    })
  })

  it('maps a Zod error to VALIDATION_FAILED with details', async () => {
    const response = await build().request('/zod')

    expect(response.status).toBe(400)
    expect(await response.json()).toMatchObject({
      error: { code: 'VALIDATION_FAILED', details: [{ path: 'name', issue: 'invalid_type' }] },
    })
  })

  it('turns an unknown error into INTERNAL without leaking its message', async () => {
    const response = await build().request('/unknown')
    const text = await response.text()

    expect(response.status).toBe(500)
    expect(text).not.toContain('hunter2')
    expect(JSON.parse(text)).toMatchObject({ error: { code: 'INTERNAL' } })
  })

  it('writes one log line per request with only the allowed fields and the cause of an unexpected error', async () => {
    const logs: LogEntry[] = []
    const app = build(logs)

    await app.request('/unknown')
    await app.request('/fine')

    expect(logs).toHaveLength(2)
    expect(logs[0]).toEqual({
      level: 'error',
      requestId: logs[0]?.requestId,
      householdId: null,
      route: 'GET /unknown',
      code: 'INTERNAL',
      cause: 'Error: unexpected failure',
      stack: logs[0]?.stack,
    })
    expect(logs[0]?.stack).toMatch(/^at /)
    expect(logs[1]).toMatchObject({ level: 'info', code: null, cause: null })
  })

  it('logs only the error name and a fixed category when a JSON body fails to parse', async () => {
    const logs: LogEntry[] = []
    const app = build(logs)

    await app.request('/body', { method: 'POST', body: '{"pin": secret-value-123' })

    expect(logs[0]?.cause).toBe('SyntaxError: request body not valid JSON')
    expect(JSON.stringify(logs)).not.toContain('secret-value-123')
  })

  it('logs the stack frames of an unexpected error without its message', async () => {
    const logs: LogEntry[] = []
    const app = build(logs)

    await app.request('/unknown')

    expect(logs[0]?.stack).toMatch(/^at /)
    expect(logs[0]?.stack).not.toContain('hunter2')
  })

  it('skips log lines below the threshold', async () => {
    const logs: LogEntry[] = []
    const app = new Hono<AppEnv>()
    app.use(
      '*',
      requestContext((entry) => logs.push(entry), 'error'),
    )
    app.get('/fine', (c) => c.text('ok'))

    await app.request('/fine')

    expect(logs).toEqual([])
  })
})
