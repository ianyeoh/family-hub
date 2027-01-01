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
}

describe('FH-41 web config', () => {
  it('returns the Cognito ids and the provider list', async () => {
    const config = await loadWebConfig(configFetch(200, VALID))

    expect(config).toEqual({
      apiBaseUrl: '',
      cognitoUserPoolId: 'us-east-1_abc123',
      cognitoClientId: 'client',
      signInProviders: ['google'],
    })
  })

  it('rejects a provider outside the union', async () => {
    await expect(
      loadWebConfig(configFetch(200, { ...VALID, signInProviders: ['github'] })),
    ).rejects.toThrow('Invalid signInProviders')
  })

  it('rejects a duplicate provider', async () => {
    await expect(
      loadWebConfig(configFetch(200, { ...VALID, signInProviders: ['google', 'google'] })),
    ).rejects.toThrow('Invalid signInProviders')
  })

  it('rejects a config with a missing client id', async () => {
    await expect(
      loadWebConfig(configFetch(200, { ...VALID, cognitoClientId: undefined })),
    ).rejects.toThrow('Invalid config.json')
  })

  it('rejects when the file cannot be loaded', async () => {
    await expect(loadWebConfig(configFetch(404, {}))).rejects.toThrow('Could not load config.json')
  })
})
