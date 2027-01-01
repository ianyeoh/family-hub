import { AppError, toHouseholdId } from '@family-hub/core'
import type { DbContext } from '../client/db-context'
import { getDocumentMeta } from './document-meta'
import { createDynamoSnapshotStore } from './dynamo-snapshot-store'

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/
const DAILY_TAGS = { retention: 'daily' }

export interface DailySnapshotObject {
  key: string
  body: Uint8Array
  tags: Record<string, string>
}

export interface CopyDailySnapshotDependencies {
  ctx: DbContext
  putObject: (object: DailySnapshotObject) => Promise<void>
}

export interface DailySnapshotTarget {
  householdId: string
  docId: string
  date: string
}

function requireDate(date: string): string {
  if (!DATE_PATTERN.test(date)) {
    throw new AppError('VALIDATION_FAILED', [{ path: 'date', issue: 'invalid_key_part' }])
  }
  return date
}

export async function copyDailySnapshot(
  target: DailySnapshotTarget,
  deps: CopyDailySnapshotDependencies,
): Promise<void> {
  const { householdId, docId } = target
  const date = requireDate(target.date)
  const meta = await getDocumentMeta(deps.ctx, householdId, docId)
  if (meta === null || meta.snapshotSeq === 0) return
  const body = await createDynamoSnapshotStore(deps.ctx).readCompressed({
    householdId,
    docId,
    snapshotSeq: meta.snapshotSeq,
  })
  if (body === null) return
  await deps.putObject({
    key: `${toHouseholdId(householdId)}/docs/${docId}/daily/${date}.bin`,
    body,
    tags: DAILY_TAGS,
  })
}
