import {
  AppError,
  ERROR_HTTP_STATUS,
  isServerErrorCode,
  messages,
  type ErrorCode,
  type ErrorDetails,
  type ErrorResponse,
} from '@family-hub/core'
import { StoreUnavailableError } from '@family-hub/db'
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
      details: error.issues.map((issue) => ({
        path: issue.path.join('.'),
        issue: issue.code === 'custom' ? issue.message : issue.code,
      })),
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
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (failure.code === 'SERVICE_UNAVAILABLE') headers['Retry-After'] = RETRY_AFTER_SECONDS
  return new Response(JSON.stringify(body), { status, headers })
}

const RETRY_AFTER_SECONDS = '1'
const MAX_STACK_FRAMES = 12

const CAUSE_CATEGORIES: Record<string, string> = {
  SyntaxError: 'request body not valid JSON',
}
const DEFAULT_CAUSE_CATEGORY = 'unexpected failure'

function describeCause(error: Error): string {
  return `${error.name}: ${CAUSE_CATEGORIES[error.name] ?? DEFAULT_CAUSE_CATEGORY}`
}

function stackFrames(error: Error): string | undefined {
  const frames = (error.stack ?? '')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.startsWith('at '))
    .slice(0, MAX_STACK_FRAMES)
  return frames.length === 0 ? undefined : frames.join('\n')
}

function isLoggedAsFault(code: ErrorCode): boolean {
  return code === 'INTERNAL' || code === 'SERVICE_UNAVAILABLE'
}

export const onError: ErrorHandler<AppEnv> = (error, c) => {
  const failure = toFailure(error)
  c.set('errorCode', failure.code)
  const docId = c.req.param('docId')
  if (docId !== undefined && isLoggedAsFault(failure.code)) c.set('errorDocId', docId)
  if (error instanceof StoreUnavailableError) {
    c.set('errorCause', `${error.causeName}: retries exhausted`)
    c.set('errorOperation', error.operation)
  } else if (failure.code === 'INTERNAL') {
    c.set('errorCause', describeCause(error))
    const stack = error.name in CAUSE_CATEGORIES ? undefined : stackFrames(error)
    if (stack !== undefined) c.set('errorStack', stack)
  }
  return errorResponse(c.get('requestId'), failure)
}
