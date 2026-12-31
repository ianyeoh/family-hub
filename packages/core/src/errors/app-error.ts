import type { ErrorCode } from './error-code'

export interface ValidationDetail {
  path: string
  issue: string
}

export type ErrorDetails = ValidationDetail[] | Record<string, unknown>

export class AppError extends Error {
  readonly code: ErrorCode
  readonly details: ErrorDetails | undefined

  constructor(code: ErrorCode, details?: ErrorDetails) {
    super(code)
    this.name = 'AppError'
    this.code = code
    this.details = details
  }
}
