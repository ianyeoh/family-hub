import { describe, expect, it } from 'vitest'
import { createFakeTokenVerifier } from '../testing/fake-token-verifier'
import { createCognitoTokenVerifier } from './token-verifier'

describe('fake token verifier', () => {
  const verifier = createFakeTokenVerifier()

  it('maps test-token-<sub> to the sub', async () => {
    expect(await verifier.verify('test-token-abc')).toEqual({ sub: 'abc' })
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
  it('turns a malformed token into UNAUTHENTICATED', async () => {
    const verifier = createCognitoTokenVerifier({
      userPoolId: 'us-east-1_abc',
      userPoolClientId: 'client',
    })

    await expect(verifier.verify('not-a-jwt')).rejects.toMatchObject({ code: 'UNAUTHENTICATED' })
  })
})
