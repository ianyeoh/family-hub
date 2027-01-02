import { AppError } from '@family-hub/core'
import { describe, expect, it } from 'vitest'
import {
  APPENDED,
  STATE,
  UPDATES,
  clientFor,
  errorBody,
  failure,
  fakeFetch,
  json,
  notJson,
} from './documents-client-support'

describe('FH-54 documents client', () => {
  it('sends Authorization and X-Client-Id', async () => {
    const { fetch, calls } = fakeFetch((call) =>
      json(
        200,
        call.method === 'POST' ? APPENDED : call.url.includes('/updates') ? UPDATES : STATE,
      ),
    )
    const client = clientFor(fetch, () => Promise.resolve('Device fhd_abc'))

    await client.getDocumentState('cal')
    await client.getDocumentUpdates({ docId: 'cal', after: 1 })
    await client.appendDocumentUpdate({ docId: 'cal', update: 'AQID' })

    expect(calls).toHaveLength(3)
    for (const call of calls) {
      expect(call.headers['Authorization']).toBe('Device fhd_abc')
      expect(call.headers['X-Client-Id']).toBe('cli_1')
    }
  })

  it('reads state and updates from the document routes', async () => {
    const { fetch, calls } = fakeFetch((call) =>
      json(200, call.url.includes('/updates') ? UPDATES : STATE),
    )
    const client = clientFor(fetch)

    expect(await client.getDocumentState('lst_1')).toEqual({ ...STATE })
    expect(await client.getDocumentUpdates({ docId: 'lst_1', after: 2 })).toEqual(UPDATES)

    expect(calls[0]).toMatchObject({ url: 'https://app.test/api/docs/lst_1', method: 'GET' })
    expect(calls[1]).toMatchObject({ url: 'https://app.test/api/docs/lst_1/updates?after=2' })
  })

  it('posts the update as a json body', async () => {
    const { fetch, calls } = fakeFetch(() => json(201, APPENDED))

    const result = await clientFor(fetch).appendDocumentUpdate({ docId: 'cal', update: 'AQID' })

    expect(result).toEqual(APPENDED)
    expect(calls[0]).toMatchObject({ url: 'https://app.test/api/docs/cal/updates', method: 'POST' })
    expect(calls[0]?.headers['Content-Type']).toBe('application/json')
    expect(JSON.parse(calls[0]?.body ?? '')).toEqual({ update: 'AQID' })
  })

  it('throws the error code from a 422 body', async () => {
    const { fetch } = fakeFetch(() => json(422, errorBody('DOCUMENT_UPDATE_REJECTED')))

    const error = await failure(() =>
      clientFor(fetch).appendDocumentUpdate({ docId: 'cal', update: 'AQID' }),
    )

    expect(error).toBeInstanceOf(AppError)
    expect(error).toMatchObject({ code: 'DOCUMENT_UPDATE_REJECTED' })
  })

  it('throws NETWORK when fetch rejects', async () => {
    const client = clientFor(() => Promise.reject(new TypeError('offline')))

    const error = await failure(() => client.getDocumentState('cal'))

    expect(error).toBeInstanceOf(AppError)
    expect(error).toMatchObject({ code: 'NETWORK' })
  })

  it.each([
    ['UNAUTHENTICATED', 'a 401 body that is not the error shape', json(401, { message: 'x' })],
    ['UNAUTHENTICATED', 'a 403 body that is not the error shape', json(403, { message: 'x' })],
    ['UNAUTHENTICATED', 'a 403 body that is not json', notJson(403)],
    ['FORBIDDEN', 'a 403 body in the error shape', json(403, errorBody('FORBIDDEN'))],
    ['RATE_LIMITED', 'a 429 body that is not json', notJson(429)],
    ['RATE_LIMITED', 'a 429 body that is not the error shape', json(429, { message: 'x' })],
    ['INTERNAL', 'a 502 body that is not json', notJson(502)],
    ['INTERNAL', 'a 200 body that breaks the schema', json(200, { seq: 'x' })],
    ['INTERNAL', 'a 200 body that is not json', { ...notJson(200), ok: true }],
  ])('throws %s for %s', async (code, _name, response) => {
    const { fetch } = fakeFetch(() => response)

    const error = await failure(() => clientFor(fetch).getDocumentState('cal'))

    expect(error).toMatchObject({ code })
  })

  it('rejects an invalid update before calling fetch', async () => {
    const { fetch, calls } = fakeFetch(() => json(201, APPENDED))

    const error = await failure(() =>
      clientFor(fetch).appendDocumentUpdate({ docId: 'cal', update: '***' }),
    )

    expect(error).toMatchObject({ code: 'VALIDATION_FAILED' })
    expect(calls).toHaveLength(0)
  })

  it('rejects a negative after before calling fetch', async () => {
    const { fetch, calls } = fakeFetch(() => json(200, UPDATES))

    const error = await failure(() =>
      clientFor(fetch).getDocumentUpdates({ docId: 'cal', after: -1 }),
    )

    expect(error).toMatchObject({ code: 'VALIDATION_FAILED' })
    expect(calls).toHaveLength(0)
  })

  it('encodes the document id in the path', async () => {
    const { fetch, calls } = fakeFetch(() => json(200, STATE))

    await clientFor(fetch).getDocumentState('a/b?c')

    expect(calls[0]?.url).toBe('https://app.test/api/docs/a%2Fb%3Fc')
  })
})
