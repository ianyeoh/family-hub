import { AppError } from '@family-hub/core'
import type { DbContext } from '../client/db-context'
import { createDynamoSnapshotStore } from './dynamo-snapshot-store'

export async function readDocumentSnapshot(
  ctx: DbContext,
  householdId: string,
  target: { docId: string; snapshotSeq: number },
): Promise<Uint8Array> {
  const bytes = await createDynamoSnapshotStore(ctx).read({ householdId, ...target })
  if (bytes === null) {
    throw new AppError('INTERNAL', { issue: 'snapshot_missing', snapshotSeq: target.snapshotSeq })
  }
  return bytes
}
