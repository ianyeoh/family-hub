import { describe, expect, it } from 'vitest'
import { ApiError, createApiClient, type HttpFetch, type HttpResponse } from './create-api-client'

type Call = { url: string; method: string | undefined; body: string | undefined }

const HOUSEHOLD = {
  household: {
    id: 'hh_01HZX3K9M2Q7R8S5T6V0W1XY2Z',
    name: 'Smith home',
    homeTz: 'Australia/Sydney',
    weekStartsOn: 1,
    createdAt: '2026-01-01T00:00:00.000Z',
    deleteRequestedAt: null,
    purgeAt: null,
  },
  members: [],
}

const REQUEST = {
  name: 'Smith home',
  homeTz: 'Australia/Sydney',
  profile: { displayName: 'Ana', colour: '#2967bd' },
}

function json(status: number, body: unknown): HttpResponse {
  return { ok: status >= 200 && status < 300, status, json: () => Promise.resolve(body) }
}

function clientFor(response: HttpResponse): {
  client: ReturnType<typeof createApiClient>
  calls: Call[]
} {
  const calls: Call[] = []
  const fetch: HttpFetch = (url, init) => {
    calls.push({ url, method: init.method, body: init.body })
    return Promise.resolve(response)
  }
  const client = createApiClient({
    baseUrl: 'https://app.test',
    fetch,
    getAccessToken: () => Promise.resolve('tok'),
    clientId: 'cli_1',
  })
  return { client, calls }
}

describe('api client household', () => {
  it('posts the create request as json', async () => {
    const { client, calls } = clientFor(json(201, HOUSEHOLD))

    const created = await client.createHousehold(REQUEST)

    expect(created.household.name).toBe('Smith home')
    expect(calls[0]).toEqual({
      url: 'https://app.test/api/household',
      method: 'POST',
      body: JSON.stringify(REQUEST),
    })
  })

  it('reads the household', async () => {
    const { client, calls } = clientFor(json(200, HOUSEHOLD))

    await client.getHousehold()

    expect(calls[0]?.url).toBe('https://app.test/api/household')
  })

  it('throws HOUSEHOLD_EXISTS from the error body', async () => {
    const { client } = clientFor(json(409, { error: { code: 'HOUSEHOLD_EXISTS' } }))

    const error = await client.createHousehold(REQUEST).catch((e: unknown) => e)

    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ status: 409, code: 'HOUSEHOLD_EXISTS' })
  })

  it('throws INTERNAL when the success body is not a household', async () => {
    const { client } = clientFor(json(201, { nope: true }))

    const error = await client.createHousehold(REQUEST).catch((e: unknown) => e)

    expect(error).toMatchObject({ code: 'INTERNAL' })
  })

  it('throws NETWORK when the request cannot be sent', async () => {
    const client = createApiClient({
      baseUrl: 'https://app.test',
      fetch: () => Promise.reject(new TypeError('offline')),
      getAccessToken: () => Promise.resolve('tok'),
      clientId: 'cli_1',
    })

    const error = await client.createHousehold(REQUEST).catch((e: unknown) => e)

    expect(error).toMatchObject({ status: null, code: 'NETWORK' })
  })
})
