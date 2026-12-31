import {
  AppError,
  ERROR_HTTP_STATUS,
  isServerErrorCode,
  messages,
  type ErrorCode,
  type ErrorDetails,
  type ErrorResponse,
} from '@family-hub/core'
import type { ErrorHandler } from 'hono'
import { ZodError } from 'zod'
import type { AppEnv } from '../app-env'

interface Failure {
  code: ErrorCode
  details: ErrorDetails | undefined
}

function toFailure(error: Error): Failure {
  if (error instanceof AppError) return { code: error.code, details: error.details }
  if (error instanceof ZodError) {
    return {
      code: 'VALIDATION_FAILED',
      details: error.issues.map((issue) => ({ path: issue.path.join('.'), issue: issue.code })),
    }
  }
  return { code: 'INTERNAL', details: undefined }
}

export function errorResponse(requestId: string, failure: Failure): Response {
  const body: ErrorResponse = {
    error: {
      code: failure.code,
      message: messages.errors[failure.code],
      requestId,
      ...(failure.details === undefined ? {} : { details: failure.details }),
    },
  }
  const status = isServerErrorCode(failure.code) ? ERROR_HTTP_STATUS[failure.code] : 500
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

const MAX_CAUSE_LENGTH = 200

function describeCause(error: Error): string {
  return `${error.name}: ${error.message}`.slice(0, MAX_CAUSE_LENGTH)
}

export const onError: ErrorHandler<AppEnv> = (error, c) => {
  const failure = toFailure(error)
  c.set('errorCode', failure.code)
  if (failure.code === 'INTERNAL') c.set('errorCause', describeCause(error))
  return errorResponse(c.get('requestId'), failure)
}
