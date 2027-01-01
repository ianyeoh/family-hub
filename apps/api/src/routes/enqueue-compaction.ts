import { COMPACTION_UPDATE_THRESHOLD, type JobMessage } from '@family-hub/core'
import { getDocumentMeta, type DbContext } from '@family-hub/db'
import type { Context } from 'hono'
import { routePath } from 'hono/route'
import type { AppEnv } from '../app-env'
import type { LogWriter } from '../middleware/request-context'

export type EnqueueJob = (message: JobMessage) => Promise<void>

export interface EnqueueCompactionDependencies {
  dbContext: DbContext
  writeLog: LogWriter
  enqueueJob: EnqueueJob
}

export async function enqueueCompactionWhenDue(
  dependencies: EnqueueCompactionDependencies,
  c: Context<AppEnv>,
  target: { householdId: string; docId: string; seq: number },
): Promise<void> {
  if (target.seq < COMPACTION_UPDATE_THRESHOLD) return
  const { householdId, docId, seq } = target
  try {
    const meta = await getDocumentMeta(dependencies.dbContext, householdId, docId)
    if (seq - (meta?.snapshotSeq ?? 0) < COMPACTION_UPDATE_THRESHOLD) return
    await dependencies.enqueueJob({ type: 'doc.compact', householdId, docId })
  } catch {
    dependencies.writeLog({
      level: 'warn',
      requestId: c.get('requestId'),
      householdId,
      route: `${c.req.method} ${routePath(c, -1)}`,
      code: 'JOB_ENQUEUE_FAILED',
      cause: null,
    })
  }
}
