import {
  AppError,
  CATCH_UP_PAGE_MAX_BYTES,
  STATE_RESPONSE_MAX_BYTES,
  DocumentUpdatesQuerySchema,
  type DocumentStateResponse,
  type DocumentUpdatesResponse,
} from '@family-hub/core'
import {
  getDocumentMeta,
  listDocumentUpdates,
  readDocumentSnapshot,
  type DbContext,
} from '@family-hub/db'
import { Hono, type Context } from 'hono'
import type { AppEnv } from '../app-env'
import { callerOf, kindOf, requireKnownDocument } from './doc-target'

const PAGE_MAX_UPDATES = 1000

const toBase64 = (bytes: Uint8Array): string => Buffer.from(bytes).toString('base64')

async function authorize(
  c: Context<AppEnv>,
  dbContext: DbContext,
): Promise<{ householdId: string; docId: string }> {
  const { session, householdId } = callerOf(c)
  const docId = c.req.param('docId') ?? ''
  const kind = kindOf(docId)
  const permission = kind === 'calendar' ? 'event:read' : 'list:read'
  if (!session.permissions.includes(permission)) throw new AppError('FORBIDDEN')
  await requireKnownDocument(dbContext, householdId, docId, kind)
  return { householdId, docId }
}

interface Target {
  householdId: string
  docId: string
}

async function pageAfter(
  dbContext: DbContext,
  target: Target,
  after: number,
  meta: { seq: number; snapshotSeq: number },
  maxBytes: number,
): Promise<DocumentUpdatesResponse> {
  const stored = await listDocumentUpdates(dbContext, target.householdId, {
    docId: target.docId,
    afterSeq: Math.max(after, meta.snapshotSeq),
    limit: PAGE_MAX_UPDATES,
    maxBytes,
  })
  const updates = stored.map((entry) => ({ seq: entry.seq, update: toBase64(entry.update) }))
  return { seq: meta.seq, snapshotSeq: meta.snapshotSeq, updates }
}

async function metaOf(
  dbContext: DbContext,
  target: Target,
): Promise<{ seq: number; snapshotSeq: number }> {
  const meta = await getDocumentMeta(dbContext, target.householdId, target.docId)
  return { seq: meta?.seq ?? 0, snapshotSeq: meta?.snapshotSeq ?? 0 }
}

export function docsReadRoutes(dependencies: { dbContext: DbContext }): Hono<AppEnv> {
  const { dbContext } = dependencies
  const routes = new Hono<AppEnv>()
  routes.get('/docs/:docId', async (c) => {
    const target = await authorize(c, dbContext)
    const meta = await metaOf(dbContext, target)
    const bytes =
      meta.snapshotSeq === 0
        ? null
        : await readDocumentSnapshot(dbContext, target.householdId, {
            docId: target.docId,
            snapshotSeq: meta.snapshotSeq,
          })
    const snapshot = bytes === null ? null : toBase64(bytes)
    const room = STATE_RESPONSE_MAX_BYTES - (snapshot?.length ?? 0)
    const page = await pageAfter(
      dbContext,
      target,
      0,
      meta,
      Math.min(CATCH_UP_PAGE_MAX_BYTES, room),
    )
    const response: DocumentStateResponse = { docId: target.docId, ...page, snapshot }
    return c.json(response)
  })
  routes.get('/docs/:docId/updates', async (c) => {
    const target = await authorize(c, dbContext)
    const { after } = DocumentUpdatesQuerySchema.parse({ after: c.req.query('after') })
    const meta = await metaOf(dbContext, target)
    return c.json(await pageAfter(dbContext, target, after, meta, CATCH_UP_PAGE_MAX_BYTES))
  })
  return routes
}
