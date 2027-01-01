import type { MiddlewareHandler } from 'hono'
import { routePath } from 'hono/route'
import type { AppEnv } from '../app-env'

export type LogLevel = 'debug' | 'info' | 'warn' | 'error'

export interface LogEntry {
  level: LogLevel
  requestId: string
  householdId: string | null
  route: string
  code: string | null
  cause: string | null
}

export type LogWriter = (entry: LogEntry) => void

const ORDER: Record<LogLevel, number> = { debug: 0, info: 1, warn: 2, error: 3 }

function levelFor(status: number): LogLevel {
  if (status >= 500) return 'error'
  return status >= 400 ? 'warn' : 'info'
}

export function requestContext(write: LogWriter, threshold: LogLevel): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const requestId = crypto.randomUUID()
    c.set('requestId', requestId)
    await next()
    c.res.headers.set('X-Request-Id', requestId)
    const level = levelFor(c.res.status)
    if (ORDER[level] < ORDER[threshold]) return
    write({
      level,
      requestId,
      householdId: c.get('session')?.householdId ?? null,
      route: `${c.req.method} ${routePath(c, -1)}`,
      code: c.get('errorCode') ?? null,
      cause: c.get('errorCause') ?? null,
    })
  }
}
