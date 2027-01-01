import { describe, expect, it } from 'vitest'
import { createFakeTokenVerifier } from '../testing/fake-token-verifier'
import { createTestApp } from '../testing/test-app'
import { createAuthorizer } from './authorize-request'

const authorize = createAuthorizer(createFakeTokenVerifier())
const { app } = createTestApp()

const VARIANTS: Array<[string, string, string]> = [
  ['GET', '/api/health/', 'a trailing slash'],
  ['GET', '//api/health', 'a doubled leading slash'],
  ['GET', '/api/Health', 'another letter case'],
  ['HEAD', '/api/health', 'the HEAD method'],
]

describe('authorizer and app path agreement', () => {
  it.each(VARIANTS)('both refuse %s %s with no token (%s)', async (method, path) => {
    const authorized = await authorize({
      rawPath: path,
      requestContext: { http: { method } },
      headers: {},
    })
    const response = await app.request(path, { method })

    expect(authorized).toEqual({ isAuthorized: false })
    expect(response.status).toBe(401)
  })

  it('denies an encoded health path at the authorizer, and the app serves only the public route it decodes to', async () => {
    const authorized = await authorize({
      rawPath: '/api/%68ealth',
      requestContext: { http: { method: 'GET' } },
      headers: {},
    })
    const response = await app.request('/api/%68ealth')

    expect(authorized).toEqual({ isAuthorized: false })
    expect(response.status).toBe(200)
  })

  it('lets the authorizer pass an encoded dot segment as an invite token while the app still refuses it', async () => {
    const authorized = await authorize({
      rawPath: '/api/invites/%2e%2e',
      requestContext: { http: { method: 'GET' } },
      headers: {},
    })
    const response = await app.request('/api/invites/%2e%2e')

    expect(authorized).toEqual({ isAuthorized: true })
    expect(response.status).toBe(401)
  })
})
