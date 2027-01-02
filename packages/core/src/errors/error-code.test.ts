import { describe, expect, it } from 'vitest'
import { ERROR_CODES, ERROR_HTTP_STATUS, isServerErrorCode } from './error-code'

const CONTRACT_STATUS: Record<string, number> = {
  UNAUTHENTICATED: 401,
  TOKEN_EXPIRED: 401,
  DEVICE_REVOKED: 401,
  FORBIDDEN: 403,
  ADMIN_CONFIRMATION_REQUIRED: 403,
  ADMIN_CONFIRMATION_INVALID: 403,
  NOT_FOUND: 404,
  VALIDATION_FAILED: 400,
  CONFLICT: 409,
  HOUSEHOLD_EXISTS: 409,
  LAST_ADMIN: 409,
  INVITE_NOT_FOUND: 404,
  INVITE_EXPIRED: 410,
  INVITE_USED: 409,
  INVITE_KIND: 409,
  INVITE_CONFLICT: 409,
  PAIRING_EXPIRED: 410,
  PAIRING_CODE_INVALID: 404,
  DOCUMENT_UPDATE_REJECTED: 422,
  DOCUMENT_TOO_LARGE: 413,
  CONNECTION_NEEDS_REAUTH: 409,
  PROVIDER_ERROR: 502,
  PROVIDER_RATE_LIMITED: 503,
  RATE_LIMITED: 429,
  INTERNAL: 500,
  SERVICE_UNAVAILABLE: 503,
  CONNECTION_SCOPES_MISSING: 400,
}

describe('error codes', () => {
  it('maps every error code to the status in the contracts table', () => {
    expect(ERROR_HTTP_STATUS).toEqual(CONTRACT_STATUS)
  })

  it('has a status for every code except the client-side NETWORK code', () => {
    const served = ERROR_CODES.filter(isServerErrorCode)

    expect(served.map((code) => ERROR_HTTP_STATUS[code])).not.toContain(undefined)
    expect(isServerErrorCode('NETWORK')).toBe(false)
    expect(served).toHaveLength(ERROR_CODES.length - 1)
  })
})
