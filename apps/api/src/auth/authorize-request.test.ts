import { describe, expect, it } from 'vitest'
import { createFakeTokenVerifier } from '../testing/fake-token-verifier'
import { createAuthorizer, type AuthorizerEvent } from './authorize-request'

const authorize = createAuthorizer(createFakeTokenVerifier())
const DEVICE_TOKEN = `Device fhd_${'A'.repeat(43)}`

function event(method: string, rawPath: string, authorization?: string): AuthorizerEvent {
  return {
    rawPath,
    requestContext: { http: { method } },
    headers: authorization === undefined ? {} : { authorization },
  }
}

const MCP_PATHS = [
  ['POST', '/mcp'],
  ['GET', '/oauth/authorize'],
  ['POST', '/oauth/token'],
  ['POST', '/oauth/revoke'],
  ['POST', '/oauth/register'],
  ['GET', '/.well-known/oauth-authorization-server'],
] as const

describe('authorizer', () => {
  it.each(MCP_PATHS)('refuses %s %s with no token and with a bad token', async (method, path) => {
    expect(await authorize(event(method, path))).toEqual({ isAuthorized: false })
    expect(await authorize(event(method, path, 'Bearer nope'))).toEqual({ isAuthorized: false })
  })

  it('allows a public route with no token', async () => {
    expect(await authorize(event('GET', '/api/health'))).toEqual({ isAuthorized: true })
    expect(await authorize(event('GET', '/api/invites/abc'))).toEqual({ isAuthorized: true })
    expect(await authorize(event('POST', '/api/invites/abc/join'))).toEqual({ isAuthorized: true })
  })

  it('denies a non-public route with no token', async () => {
    expect(await authorize(event('GET', '/api/session'))).toEqual({ isAuthorized: false })
    expect(await authorize(event('POST', '/api/health'))).toEqual({ isAuthorized: false })
  })

  it('allows a valid Bearer token', async () => {
    expect(await authorize(event('GET', '/api/session', 'Bearer test-token-user1'))).toEqual({
      isAuthorized: true,
    })
  })

  it('denies an expired or malformed token', async () => {
    for (const header of [
      'Bearer test-token-expired',
      'Bearer nope',
      'Bearer',
      'Basic abc',
      'test-token-user1',
    ]) {
      expect(await authorize(event('GET', '/api/session', header))).toEqual({ isAuthorized: false })
    }
  })

  it('allows a well-formed Device token', async () => {
    expect(await authorize(event('GET', '/api/session', DEVICE_TOKEN))).toEqual({
      isAuthorized: true,
    })
  })

  it('denies a Device token that is not well formed', async () => {
    for (const header of [
      `Device fhd_${'A'.repeat(42)}`,
      `Device fhd_${'A'.repeat(44)}`,
      `Device fhd_${'+'.repeat(43)}`,
      `Device ${'A'.repeat(43)}`,
    ]) {
      expect(await authorize(event('GET', '/api/session', header))).toEqual({ isAuthorized: false })
    }
  })
})
