import {
  AppError,
  AppendUpdateRequestSchema,
  CALENDAR_DOC_ID,
  DOCUMENT_UPDATES_PER_MINUTE,
  MAX_UPDATE_BYTES,
  checkDocumentChange,
  isEntityId,
  type AppendUpdateResponse,
  type Clock,
  type OriginRange,
  type Permission,
  type Session,
} from '@family-hub/core'
import {
  appendDocumentUpdate,
  enforceRateLimit,
  listExists,
  lookupOriginRanges,
  type DbContext,
} from '@family-hub/db'
import { Hono, type Context } from 'hono'
import { routePath } from 'hono/route'
import type { AppEnv } from '../app-env'
import type { LogWriter } from '../middleware/request-context'
import { enqueueCompactionWhenDue, type EnqueueJob } from './enqueue-compaction'
import type { PublishDocUpdate } from '../realtime/doc-update-message'

export interface DocsDependencies {
  dbContext: DbContext
  clock: Clock
  writeLog: LogWriter
  publishDocUpdate: PublishDocUpdate
  enqueueJob: EnqueueJob
}

const CALENDAR_WRITE_PERMISSIONS: Permission[] = [
  'event:create',
  'event:edit:own',
  'event:edit:any',
  'event:delete:own',
  'event:delete:any',
]

const PUBLISH_TIMEOUT_MS = 1500
const MAX_BODY_BYTES = Math.ceil(MAX_UPDATE_BYTES / 3) * 4 + 1024

type DocumentKind = 'calendar' | 'list'

interface Caller {
  session: Session
  householdId: string
}

function callerOf(c: Context<AppEnv>): Caller {
  const session = c.get('session')
  if (session === undefined) throw new AppError('UNAUTHENTICATED')
  if (session.householdId === null) throw new AppError('FORBIDDEN')
  return { session, householdId: session.householdId }
}

function kindOf(docId: string): DocumentKind {
  if (docId === CALENDAR_DOC_ID) return 'calendar'
  if (docId.startsWith('lst_')) return 'list'
  throw new AppError('NOT_FOUND')
}

function requireWritePermission(session: Session, kind: DocumentKind): void {
  const allowed =
    kind === 'calendar'
      ? CALENDAR_WRITE_PERMISSIONS.some((permission) => session.permissions.includes(permission))
      : session.permissions.includes('list:edit')
  if (!allowed) throw new AppError('FORBIDDEN')
}

async function requireKnownDocument(
  dependencies: DocsDependencies,
  householdId: string,
  docId: string,
  kind: DocumentKind,
): Promise<void> {
  if (kind === 'calendar') return
  const found =
    isEntityId('lst', docId) && (await listExists(dependencies.dbContext, householdId, docId))
  if (!found) throw new AppError('NOT_FOUND')
}

function requireDeclaredSizeWithinLimit(c: Context<AppEnv>): void {
  const declared = Number(c.req.header('Content-Length') ?? 0)
  if (declared > MAX_BODY_BYTES) throw new AppError('DOCUMENT_TOO_LARGE')
}

async function readUpdate(c: Context<AppEnv>): Promise<Uint8Array> {
  requireDeclaredSizeWithinLimit(c)
  const body: unknown = await c.req.json().catch(() => {
    throw new AppError('VALIDATION_FAILED', [{ path: 'body', issue: 'invalid_json' }])
  })
  const parsed = AppendUpdateRequestSchema.safeParse(body)
  if (!parsed.success) {
    if (parsed.error.issues.some((issue) => issue.code === 'too_big')) {
      throw new AppError('DOCUMENT_TOO_LARGE')
    }
    throw parsed.error
  }
  const bytes = Buffer.from(parsed.data.update, 'base64')
  if (bytes.byteLength > MAX_UPDATE_BYTES) throw new AppError('DOCUMENT_TOO_LARGE')
  return new Uint8Array(bytes)
}

function rangesMatchDocument(kind: DocumentKind, ranges: OriginRange[]): boolean {
  const prefix = kind === 'calendar' ? 'evt_' : 'itm_'
  return ranges.every((range) => range.eventId.startsWith(prefix))
}

async function publish(
  dependencies: DocsDependencies,
  c: Context<AppEnv>,
  message: Parameters<PublishDocUpdate>[0],
): Promise<void> {
  let timer: NodeJS.Timeout | undefined
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error('publish_timeout'))
    }, PUBLISH_TIMEOUT_MS)
  })
  const publishing = Promise.resolve().then(() =>
    dependencies.publishDocUpdate(message, { requestId: c.get('requestId') }),
  )
  await Promise.race([publishing, timeout])
    .catch(() => {
      dependencies.writeLog({
        level: 'warn',
        requestId: c.get('requestId'),
        householdId: message.householdId,
        route: `${c.req.method} ${routePath(c, -1)}`,
        code: 'REALTIME_PUBLISH_FAILED',
        cause: null,
      })
    })
    .finally(() => {
      clearTimeout(timer)
    })
}

export function docsRoutes(dependencies: DocsDependencies): Hono<AppEnv> {
  const routes = new Hono<AppEnv>()
  routes.post('/docs/:docId/updates', async (c) => {
    const { session, householdId } = callerOf(c)
    const docId = c.req.param('docId')
    const kind = kindOf(docId)
    requireWritePermission(session, kind)
    await requireKnownDocument(dependencies, householdId, docId, kind)
    const update = await readUpdate(c)
    const now = dependencies.clock.now()
    await enforceRateLimit(dependencies.dbContext, householdId, {
      principalId: session.memberId ?? session.userId,
      now,
      limit: DOCUMENT_UPDATES_PER_MINUTE,
    })
    const checked = await checkDocumentChange({
      principal: { permissions: session.permissions, memberId: session.memberId, kind: 'member' },
      update,
      lookupOrigins: (ids) =>
        lookupOriginRanges(dependencies.dbContext, householdId, { docId }, ids),
      lookupExisting: (ids) => Promise.resolve(ids.map(() => null)),
    })
    if (!checked.ok) {
      throw new AppError('DOCUMENT_UPDATE_REJECTED', { reason: checked.reason })
    }
    if (!rangesMatchDocument(kind, checked.newRanges)) {
      throw new AppError('DOCUMENT_UPDATE_REJECTED', { reason: 'invalid_document' })
    }
    const clientId = c.req.header('X-Client-Id') ?? ''
    const seq = await appendDocumentUpdate(dependencies.dbContext, householdId, {
      docId,
      update,
      by: session.memberId,
      clientId,
      at: now,
      newRanges: checked.newRanges,
    })
    await publish(dependencies, c, {
      householdId,
      docId,
      seq,
      update: Buffer.from(update).toString('base64'),
      byMemberId: session.memberId,
      clientId,
    })
    await enqueueCompactionWhenDue(dependencies, c, { householdId, docId, seq })
    const response: AppendUpdateResponse = { seq, openItemCount: null }
    return c.json(response)
  })
  return routes
}
