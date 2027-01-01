import { describe, expect, it } from 'vitest'
import { createFakeTokenVerifier } from '../testing/fake-token-verifier'
import {
  CLIENT_ID,
  POOL_ID,
  generateSigningKey,
  jwksFor,
  signHs256,
  signRs256,
  signUnsecured,
  type TokenOptions,
} from './cognito-token-fixture'
import { createCognitoTokenVerifier } from './token-verifier'

describe('fake token verifier', () => {
  const verifier = createFakeTokenVerifier()

  it('maps test-token-<sub> to the sub', async () => {
    expect(await verifier.verify('test-token-abc')).toEqual({ sub: 'abc', username: 'abc' })
  })

  it('maps test-token-<sub>~<username> to the sub and the username claim', async () => {
    expect(await verifier.verify('test-token-s1~maria')).toEqual({ sub: 's1', username: 'maria' })
  })

  it('maps test-token-expired to TOKEN_EXPIRED', async () => {
    await expect(verifier.verify('test-token-expired')).rejects.toMatchObject({
      code: 'TOKEN_EXPIRED',
    })
  })

  it('maps anything else to UNAUTHENTICATED', async () => {
    await expect(verifier.verify('other')).rejects.toMatchObject({ code: 'UNAUTHENTICATED' })
    await expect(verifier.verify('test-token-')).rejects.toMatchObject({ code: 'UNAUTHENTICATED' })
  })
})

describe('cognito token verifier', () => {
  const key = generateSigningKey()
  const verifier = createCognitoTokenVerifier({
    userPoolId: POOL_ID,
    userPoolClientId: CLIENT_ID,
    jwks: jwksFor(key),
  })
  const past = Math.floor(Date.now() / 1000) - 7200

  it('accepts a valid access token and returns its sub', async () => {
    expect(await verifier.verify(signRs256(key))).toEqual({ sub: 'user-1', username: 'user-1' })
  })

  it.each<[string, TokenOptions]>([
    ['an ID token', { claims: { token_use: 'id', aud: CLIENT_ID } }],
    ['a token for another client', { claims: { client_id: 'other-client' } }],
    [
      'a token from another pool',
      {
        claims: { iss: 'https://cognito-idp.us-east-1.amazonaws.com/us-east-1_other' },
      },
    ],
    ['a token signed by another key', { key: generateSigningKey() }],
  ])('refuses %s', async (_name, options) => {
    await expect(verifier.verify(signRs256(options.key ?? key, options))).rejects.toMatchObject({
      code: 'UNAUTHENTICATED',
    })
  })

  it('refuses a token with alg none', async () => {
    await expect(verifier.verify(signUnsecured())).rejects.toMatchObject({
      code: 'UNAUTHENTICATED',
    })
  })

  it('refuses an HS256 token', async () => {
    await expect(verifier.verify(signHs256('secret'))).rejects.toMatchObject({
      code: 'UNAUTHENTICATED',
    })
  })

  it('reports an expired token as TOKEN_EXPIRED', async () => {
    const token = signRs256(key, { claims: { iat: past, exp: past + 60 } })

    await expect(verifier.verify(token)).rejects.toMatchObject({ code: 'TOKEN_EXPIRED' })
  })

  it('turns a malformed token into UNAUTHENTICATED', async () => {
    await expect(verifier.verify('not-a-jwt')).rejects.toMatchObject({ code: 'UNAUTHENTICATED' })
  })
})
