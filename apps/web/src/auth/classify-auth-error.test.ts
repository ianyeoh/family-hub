import { describe, expect, it } from 'vitest'
import { classifyAuthError } from './classify-auth-error'

function failure(name: string, message = ''): Error {
  return Object.assign(new Error(message), { name })
}

describe('FH-41 auth error classification', () => {
  it('reports wrong credentials for a wrong password', () => {
    expect(
      classifyAuthError(failure('NotAuthorizedException', 'Incorrect username or password.')),
    ).toBe('wrong')
  })

  it('reports wrong credentials for an unknown username', () => {
    expect(classifyAuthError(failure('UserNotFoundException'))).toBe('wrong')
  })

  it('reports locked when Cognito reports too many attempts', () => {
    expect(classifyAuthError(failure('NotAuthorizedException', 'Password attempts exceeded'))).toBe(
      'locked',
    )
    expect(classifyAuthError(failure('TooManyRequestsException'))).toBe('locked')
    expect(classifyAuthError(failure('LimitExceededException'))).toBe('locked')
  })

  it('reports an expired temporary password', () => {
    expect(
      classifyAuthError(
        failure(
          'NotAuthorizedException',
          'Temporary password has expired and must be reset by an administrator.',
        ),
      ),
    ).toBe('tempExpired')
  })

  it('reports invalid password when the new password breaks the pool policy', () => {
    expect(classifyAuthError(failure('InvalidPasswordException'))).toBe('invalidPassword')
  })

  it('reports offline when the network failed', () => {
    expect(classifyAuthError(failure('NetworkError', 'Failed to fetch'))).toBe('offline')
  })

  it('reports unavailable for a Cognito server error', () => {
    expect(
      classifyAuthError(Object.assign(failure('InternalErrorException'), { statusCode: 500 })),
    ).toBe('unavailable')
  })

  it('reports an ended session when the refresh token is revoked or expired', () => {
    expect(
      classifyAuthError(failure('NotAuthorizedException', 'Refresh Token has been revoked')),
    ).toBe('sessionEnded')
    expect(classifyAuthError(failure('NotAuthorizedException', 'Refresh Token has expired'))).toBe(
      'sessionEnded',
    )
  })

  it('reports failed for anything else', () => {
    expect(classifyAuthError(failure('SomethingElse'))).toBe('failed')
    expect(classifyAuthError('text')).toBe('failed')
  })
})
