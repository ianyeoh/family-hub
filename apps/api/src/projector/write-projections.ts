import { TransactionCanceledException } from '@aws-sdk/client-dynamodb'
import { TransactWriteCommand } from '@aws-sdk/lib-dynamodb'
import {
  projectorsFor,
  type DbContext,
  type DocumentAround,
  type ProjectionItem,
  type TransactItem,
} from '@family-hub/db'
import type { ProjectorDependencies } from './projector-dependencies'
import type { StoredUpdateRecord } from './parse-stream-event'

function toTransactItem(ctx: DbContext, item: ProjectionItem): TransactItem {
  return 'Update' in item
    ? { Update: { ...item.Update, TableName: ctx.tableName } }
    : { Put: { ...item.Put, TableName: ctx.tableName } }
}

function isMissingTarget(error: unknown): boolean {
  return (
    error instanceof TransactionCanceledException &&
    (error.CancellationReasons ?? []).some((reason) => reason.Code === 'ConditionalCheckFailed')
  )
}

export async function writeProjections(
  record: StoredUpdateRecord,
  around: DocumentAround,
  deps: ProjectorDependencies,
): Promise<void> {
  const { householdId, docId, seq, update } = record
  const items = projectorsFor(docId).flatMap((project) =>
    project({ householdId, docId, ...around, update }),
  )
  if (items.length === 0) return
  try {
    await deps.db.client.send(
      new TransactWriteCommand({
        TransactItems: items.map((item) => toTransactItem(deps.db, item)),
      }),
    )
  } catch (error) {
    if (!isMissingTarget(error)) throw error
    deps.writeLog({ level: 'warn', householdId, docId, seq, code: 'PROJECTION_TARGET_MISSING' })
  }
}
