import {
  AppError,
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

async function pageAfter(
  dbContext: DbContext,
  target: { householdId: string; docId: string },
  after: number,
): Promise<DocumentUpdatesResponse> {
  const meta = await getDocumentMeta(dbContext, target.householdId, target.docId)
  const seq = meta?.seq ?? 0
  const snapshotSeq = meta?.snapshotSeq ?? 0
  const stored = await listDocumentUpdates(dbContext, target.householdId, {
    docId: target.docId,
    afterSeq: Math.max(after, snapshotSeq),
    limit: PAGE_MAX_UPDATES,
  })
  const updates = stored.map((entry) => ({ seq: entry.seq, update: toBase64(entry.update) }))
  return { seq, snapshotSeq, updates }
}

export function docsReadRoutes(dependencies: { dbContext: DbContext }): Hono<AppEnv> {
  const { dbContext } = dependencies
  const routes = new Hono<AppEnv>()
  routes.get('/docs/:docId', async (c) => {
    const target = await authorize(c, dbContext)
    const page = await pageAfter(dbContext, target, 0)
    const bytes =
      page.snapshotSeq === 0
        ? null
        : await readDocumentSnapshot(dbContext, target.householdId, {
            docId: target.docId,
            snapshotSeq: page.snapshotSeq,
          })
    const response: DocumentStateResponse = {
      docId: target.docId,
      ...page,
      snapshot: bytes === null ? null : toBase64(bytes),
    }
    return c.json(response)
  })
  routes.get('/docs/:docId/updates', async (c) => {
    const target = await authorize(c, dbContext)
    const { after } = DocumentUpdatesQuerySchema.parse({ after: c.req.query('after') })
    return c.json(await pageAfter(dbContext, target, after))
  })
  return routes
}
