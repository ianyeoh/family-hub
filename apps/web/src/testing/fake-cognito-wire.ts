export const ISSUER = 'https://cognito-idp.us-east-1.amazonaws.com/us-east-1_test'

export function encode(value: unknown): string {
  return btoa(JSON.stringify(value)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')
}

export function makeJwt(payload: Record<string, unknown>): string {
  return `${encode({ alg: 'none' })}.${encode(payload)}.signature`
}

export function cognitoResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/x-amz-json-1.1' },
  })
}

export function cognitoError(type: string, message: string, status = 400): Response {
  return cognitoResponse(status, { __type: type, message })
}

export function readBody(init: RequestInit): Record<string, unknown> {
  const parsed: unknown = JSON.parse(typeof init.body === 'string' ? init.body : '{}')
  return typeof parsed === 'object' && parsed !== null
    ? Object.fromEntries(Object.entries(parsed))
    : {}
}

export function readTarget(init: RequestInit): string {
  const headers = new Headers(init.headers)
  return headers.get('X-Amz-Target')?.split('.')[1] ?? ''
}

export function readAuthParameter(body: Record<string, unknown>, field: string): string {
  const parameters: unknown = body['AuthParameters'] ?? body['ChallengeResponses']
  if (typeof parameters !== 'object' || parameters === null) return ''
  const value: unknown = Reflect.get(parameters, field)
  return typeof value === 'string' ? value : ''
}
