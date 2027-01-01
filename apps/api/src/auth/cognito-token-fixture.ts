import { createHmac, createSign, generateKeyPairSync, type KeyObject } from 'node:crypto'
import type { Jwks } from 'aws-jwt-verify/jwk'

export const POOL_ID = 'us-east-1_testpool'
export const CLIENT_ID = 'test-client'
export const ISSUER = `https://cognito-idp.us-east-1.amazonaws.com/${POOL_ID}`
const KEY_ID = 'key-1'
const ONE_HOUR_SECONDS = 3600

export interface TokenOptions {
  claims?: Record<string, unknown>
  header?: Record<string, unknown>
  key?: KeyObject
}

export function generateSigningKey(): KeyObject {
  return generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey
}

export function jwksFor(key: KeyObject): Jwks {
  const { n, e } = key.export({ format: 'jwk' })
  return { keys: [{ kty: 'RSA', kid: KEY_ID, alg: 'RS256', use: 'sig', n: n ?? '', e: e ?? '' }] }
}

function encode(value: unknown): string {
  return Buffer.from(JSON.stringify(value)).toString('base64url')
}

function baseClaims(): Record<string, unknown> {
  const now = Math.floor(Date.now() / 1000)
  return {
    sub: 'user-1',
    username: 'user-1',
    iss: ISSUER,
    client_id: CLIENT_ID,
    token_use: 'access',
    iat: now,
    exp: now + ONE_HOUR_SECONDS,
  }
}

export function signRs256(key: KeyObject, options: TokenOptions = {}): string {
  const header = { alg: 'RS256', kid: KEY_ID, typ: 'JWT', ...options.header }
  const payload = { ...baseClaims(), ...options.claims }
  const input = `${encode(header)}.${encode(payload)}`
  const signature = createSign('RSA-SHA256').update(input).sign(key).toString('base64url')
  return `${input}.${signature}`
}

export function signUnsecured(): string {
  return `${encode({ alg: 'none', kid: KEY_ID })}.${encode(baseClaims())}.`
}

export function signHs256(secret: string): string {
  const input = `${encode({ alg: 'HS256', kid: KEY_ID })}.${encode(baseClaims())}`
  return `${input}.${createHmac('sha256', secret).update(input).digest('base64url')}`
}
