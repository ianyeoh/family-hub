import { describe, expect, it } from 'vitest'
import { ApiError, createApiClient, type HttpFetch, type HttpResponse } from './create-api-client'

type Call = { url: string; headers: Record<string, string> }

function fakeFetch(respond: (call: Call) => HttpResponse): { fetch: HttpFetch; calls: Call[] } {
  const calls: Call[] = []
  const fakedFetch: HttpFetch = (url, init) => {
    const call = { url, headers: init.headers }
    calls.push(call)
    return Promise.resolve(respond(call))
  }
  return { fetch: fakedFetch, calls }
}

const SESSION = {
  userId: 'u1',
  householdId: null,
  memberId: null,
  role: null,
  permissions: [],
}

function json(status: number, body: unknown): HttpResponse {
  return { ok: status >= 200 && status < 300, status, json: () => Promise.resolve(body) }
}

function notJson(status: number): HttpResponse {
  return { ok: false, status, json: () => Promise.reject(new SyntaxError('not json')) }
}

describe('FH-41 api client session', () => {
  it('sends the access token and client id to the session route', async () => {
    const { fetch, calls } = fakeFetch(() => json(200, SESSION))
    const client = createApiClient({
      baseUrl: 'https://app.test',
      fetch,
      getAccessToken: () => Promise.resolve('tok'),
      clientId: 'cli_1',
    })

    const session = await client.getSession()

    expect(session.userId).toBe('u1')
    expect(calls[0]?.url).toBe('https://app.test/api/session')
    expect(calls[0]?.headers['Authorization']).toBe('Bearer tok')
    expect(calls[0]?.headers['X-Client-Id']).toBe('cli_1')
  })

  it('throws an api error carrying the status and code when the route answers 401', async () => {
    const { fetch } = fakeFetch(() => json(401, { code: 'TOKEN_EXPIRED' }))
    const client = createApiClient({
      baseUrl: '',
      fetch,
      getAccessToken: () => Promise.resolve('tok'),
      clientId: 'cli_1',
    })

    const error = await client.getSession().catch((caught: unknown) => caught)

    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ status: 401, code: 'TOKEN_EXPIRED' })
  })

  it('throws an api error with no status when the network fails', async () => {
    const client = createApiClient({
      baseUrl: '',
      fetch: () => Promise.reject(new TypeError('offline')),
      getAccessToken: () => Promise.resolve('tok'),
      clientId: 'cli_1',
    })

    const error = await client.getSession().catch((caught: unknown) => caught)

    expect(error).toMatchObject({ status: null, code: 'NETWORK' })
  })

  it('throws an api error when the body is not a session', async () => {
    const { fetch } = fakeFetch(() => json(200, { nope: true }))
    const client = createApiClient({
      baseUrl: '',
      fetch,
      getAccessToken: () => Promise.resolve('tok'),
      clientId: 'cli_1',
    })

    const error = await client.getSession().catch((caught: unknown) => caught)

    expect(error).toMatchObject({ status: 200, code: 'INTERNAL' })
  })

  it('throws an api error with the code from a non-json failure body', async () => {
    const { fetch } = fakeFetch(() => notJson(502))
    const client = createApiClient({
      baseUrl: '',
      fetch,
      getAccessToken: () => Promise.resolve('tok'),
      clientId: 'cli_1',
    })

    const error = await client.getSession().catch((caught: unknown) => caught)

    expect(error).toMatchObject({ status: 502, code: 'INTERNAL' })
  })

  it('keeps the UNAUTHENTICATED code from a 401 body', async () => {
    const { fetch } = fakeFetch(() => json(401, { code: 'UNAUTHENTICATED' }))
    const client = createApiClient({
      baseUrl: '',
      fetch,
      getAccessToken: () => Promise.resolve('tok'),
      clientId: 'cli_1',
    })

    const error = await client.getSession().catch((caught: unknown) => caught)

    expect(error).toMatchObject({ status: 401, code: 'UNAUTHENTICATED' })
  })

  it.each([
    ['a role outside the list', { ...SESSION, role: 'owner' }],
    ['permissions that are not strings', { ...SESSION, permissions: [1] }],
    ['a household id that is a number', { ...SESSION, householdId: 5 }],
    ['a body that is not an object', 'text'],
  ])('throws an api error when the body has %s', async (_name, body) => {
    const { fetch } = fakeFetch(() => json(200, body))
    const client = createApiClient({
      baseUrl: '',
      fetch,
      getAccessToken: () => Promise.resolve('tok'),
      clientId: 'cli_1',
    })

    const error = await client.getSession().catch((caught: unknown) => caught)

    expect(error).toMatchObject({ code: 'INTERNAL' })
  })

  it('accepts an adult session with a household', async () => {
    const adult = { ...SESSION, householdId: 'hh_1', memberId: 'mem_1', role: 'adult' }
    const { fetch } = fakeFetch(() => json(200, adult))
    const client = createApiClient({
      baseUrl: '',
      fetch,
      getAccessToken: () => Promise.resolve('tok'),
      clientId: 'cli_1',
    })

    expect(await client.getSession()).toEqual(adult)
  })
})
