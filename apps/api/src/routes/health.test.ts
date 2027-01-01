import { describe, expect, it } from 'vitest'
import { createTestApp } from '../testing/test-app'

describe('GET /api/health', () => {
  it('answers 200 with status ok and no token', async () => {
    const { app } = createTestApp()

    const response = await app.request('/api/health')

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ status: 'ok', stage: 'dev' })
    expect(response.headers.get('X-Request-Id')).toMatch(/^[0-9a-f-]{36}$/)
  })
})
