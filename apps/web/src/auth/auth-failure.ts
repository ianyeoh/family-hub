import { classifyAuthError, type AuthFailureKind } from './classify-auth-error'

export class AuthFailure extends Error {
  readonly kind: AuthFailureKind

  constructor(kind: AuthFailureKind) {
    super(kind)
    this.name = 'AuthFailure'
    this.kind = kind
  }
}

export function toAuthFailure(error: unknown): AuthFailure {
  return error instanceof AuthFailure ? error : new AuthFailure(classifyAuthError(error))
}
