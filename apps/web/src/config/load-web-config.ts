import { parseSignInProviders, type SignInProvider } from '@family-hub/core'

export type WebConfig = {
  apiBaseUrl: string
  cognitoUserPoolId: string
  cognitoClientId: string
  signInProviders: SignInProvider[]
}

const CONFIG_PATH = '/config.json'

function readString(source: Record<string, unknown>, field: string): string {
  const value = source[field]
  if (typeof value !== 'string') throw new Error(`Invalid config.json: ${field}`)
  return value
}

function readRequiredString(source: Record<string, unknown>, field: string): string {
  const value = readString(source, field)
  if (value === '') throw new Error(`Invalid config.json: ${field}`)
  return value
}

export async function loadWebConfig(fetchConfig: typeof fetch): Promise<WebConfig> {
  const response = await fetchConfig(CONFIG_PATH)
  if (!response.ok) throw new Error('Could not load config.json')
  const body: unknown = await response.json()
  if (typeof body !== 'object' || body === null) throw new Error('Invalid config.json')
  const source = Object.fromEntries(Object.entries(body))
  return {
    apiBaseUrl: readString(source, 'apiBaseUrl'),
    cognitoUserPoolId: readRequiredString(source, 'cognitoUserPoolId'),
    cognitoClientId: readRequiredString(source, 'cognitoClientId'),
    signInProviders: parseSignInProviders(source['signInProviders']),
  }
}
