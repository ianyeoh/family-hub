import { AppError, type ErrorCode } from '@family-hub/core'

export type ConnectorErrorKind = 'auth_failed' | 'rate_limited' | 'unavailable'

const APP_ERROR_CODES: Record<ConnectorErrorKind, ErrorCode> = {
  auth_failed: 'CONNECTION_NEEDS_REAUTH',
  rate_limited: 'PROVIDER_RATE_LIMITED',
  unavailable: 'PROVIDER_ERROR',
}

export class ConnectorError extends Error {
  readonly kind: ConnectorErrorKind

  constructor(kind: ConnectorErrorKind) {
    super(kind)
    this.name = 'ConnectorError'
    this.kind = kind
  }

  toAppError(): AppError {
    return new AppError(APP_ERROR_CODES[this.kind])
  }
}
