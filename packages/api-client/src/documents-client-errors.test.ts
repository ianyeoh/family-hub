import { AppError } from '@family-hub/core'
import { describe, expect, it } from 'vitest'
import { STATE, clientFor, failure, fakeFetch, json } from './documents-client-support'

describe('FH-241 documents client error paths', () => {
  it('forwards error details from the response body', async () => {
    const details = [{ path: 'update', issue: 'too_large' }]
    const { fetch } = fakeFetch(() =>
      json(422, { error: { code: 'VALIDATION_FAILED', message: 'x', requestId: 'r', details } }),
    )

    const error = await failure(() =>
      clientFor(fetch).appendDocumentUpdate({ docId: 'cal', update: 'AQID' }),
    )

    expect(error).toMatchObject({ code: 'VALIDATION_FAILED', details })
  })

  it('throws NETWORK when fetch throws synchronously', async () => {
    const client = clientFor(() => {
      throw new TypeError('bad url')
    })

    const error = await failure(() => client.getDocumentState('cal'))

    expect(error).toBeInstanceOf(AppError)
    expect(error).toMatchObject({ code: 'NETWORK' })
  })

  it('throws UNAUTHENTICATED when getAuthHeader rejects, without calling fetch', async () => {
    const { fetch, calls } = fakeFetch(() => json(200, STATE))
    const client = clientFor(fetch, () => Promise.reject(new Error('no token')))

    const error = await failure(() => client.getDocumentState('cal'))

    expect(error).toBeInstanceOf(AppError)
    expect(error).toMatchObject({ code: 'UNAUTHENTICATED' })
    expect(calls).toHaveLength(0)
  })

  it('keeps the code of an AppError thrown by getAuthHeader', async () => {
    const { fetch } = fakeFetch(() => json(200, STATE))
    const client = clientFor(fetch, () => Promise.reject(new AppError('TOKEN_EXPIRED')))

    const error = await failure(() => client.getDocumentState('cal'))

    expect(error).toMatchObject({ code: 'TOKEN_EXPIRED' })
  })

  it('throws UNAUTHENTICATED when getAuthHeader throws synchronously', async () => {
    const { fetch } = fakeFetch(() => json(200, STATE))
    const client = clientFor(fetch, () => {
      throw new Error('no token')
    })

    const error = await failure(() => client.getDocumentState('cal'))

    expect(error).toMatchObject({ code: 'UNAUTHENTICATED' })
  })

  it('strips trailing slashes from baseUrl', async () => {
    const { fetch, calls } = fakeFetch(() => json(200, STATE))

    await clientFor(fetch, undefined, 'https://app.test//').getDocumentState('cal')

    expect(calls[0]?.url).toBe('https://app.test/api/docs/cal')
  })
})
