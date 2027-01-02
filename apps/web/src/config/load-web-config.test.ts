import { AppError } from '@family-hub/core'
import { describe, expect, it } from 'vitest'
import { loadWebConfig } from './load-web-config'

function configFetch(status: number, body: unknown): typeof fetch {
  return () => Promise.resolve(new Response(JSON.stringify(body), { status }))
}

const VALID = {
  apiBaseUrl: '',
  cognitoUserPoolId: 'us-east-1_abc123',
  cognitoClientId: 'client',
  signInProviders: ['google'],
  realtimeHttpHost: 'http.example.com',
  realtimeRealtimeHost: 'rt.example.com',
}

async function failure(promise: Promise<unknown>): Promise<AppError> {
  const error: unknown = await promise.catch((caught: unknown) => caught)
  if (!(error instanceof AppError)) throw new Error('expected an AppError')
  return error
}

function pathsOf(error: AppError): string[] {
  const details = error.details
  return Array.isArray(details) ? details.map((detail) => detail.path) : []
}

describe('web config', () => {
  it('returns the parsed config', async () => {
    const config = await loadWebConfig(configFetch(200, { ...VALID, extra: 'ignored' }))

    expect(config).toEqual(VALID)
  })

  it('returns the sign-in fields when the realtime hosts are missing', async () => {
    const { realtimeHttpHost, realtimeRealtimeHost, ...signInOnly } = VALID

    const config = await loadWebConfig(configFetch(200, signInOnly))

    expect(config).toEqual(signInOnly)
    expect([realtimeHttpHost, realtimeRealtimeHost]).toHaveLength(2)
  })

  it('returns the sign-in fields when the realtime hosts are empty', async () => {
    const config = await loadWebConfig(
      configFetch(200, { ...VALID, realtimeHttpHost: '', realtimeRealtimeHost: '' }),
    )

    expect(config.cognitoClientId).toBe('client')
    expect(config.realtimeHttpHost).toBeUndefined()
    expect(config.realtimeRealtimeHost).toBeUndefined()
  })

  it('throws VALIDATION_FAILED naming a malformed host', async () => {
    const error = await failure(
      loadWebConfig(configFetch(200, { ...VALID, realtimeHttpHost: 'bad host' })),
    )

    expect(error.code).toBe('VALIDATION_FAILED')
    expect(pathsOf(error)).toEqual(['realtimeHttpHost'])
  })

  it('names every missing key', async () => {
    const error = await failure(loadWebConfig(configFetch(200, {})))

    expect(pathsOf(error)).toEqual(
      expect.arrayContaining([
        'apiBaseUrl',
        'cognitoUserPoolId',
        'cognitoClientId',
        'signInProviders',
      ]),
    )
  })

  it('rejects an empty client id', async () => {
    const error = await failure(loadWebConfig(configFetch(200, { ...VALID, cognitoClientId: '' })))

    expect(error.code).toBe('VALIDATION_FAILED')
  })

  it('rejects a host written with a scheme', async () => {
    const error = await failure(
      loadWebConfig(configFetch(200, { ...VALID, realtimeRealtimeHost: 'https://rt.example.com' })),
    )

    expect(pathsOf(error)).toEqual(['realtimeRealtimeHost'])
  })

  it('rejects a provider outside the union', async () => {
    const error = await failure(
      loadWebConfig(configFetch(200, { ...VALID, signInProviders: ['github'] })),
    )

    expect(error.code).toBe('VALIDATION_FAILED')
  })

  it('rejects a duplicate provider', async () => {
    const error = await failure(
      loadWebConfig(configFetch(200, { ...VALID, signInProviders: ['google', 'google'] })),
    )

    expect(error.code).toBe('VALIDATION_FAILED')
  })

  it('rejects a body that is not an object', async () => {
    const error = await failure(loadWebConfig(configFetch(200, 'text')))

    expect(error.code).toBe('VALIDATION_FAILED')
  })

  it('rejects when the file cannot be loaded', async () => {
    const error = await failure(loadWebConfig(configFetch(404, {})))

    expect(error.code).toBe('SERVICE_UNAVAILABLE')
  })
})
