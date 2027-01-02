import { AppError } from '@family-hub/core'
import type { DbContext } from '../client/db-context'
import { updateKey } from '../keys/update-key'
import { readBytes, readNumber } from '../mappers/item-fields'
import { queryAll } from '../queries/query-all'
import { getDocumentMeta } from './document-meta'
import { createDynamoSnapshotStore } from './dynamo-snapshot-store'
import type { SnapshotStore } from './snapshot-store'

export interface StoredUpdate {
  seq: number
  update: Uint8Array
}

export interface DocumentState {
  seq: number
  snapshotSeq: number
  snapshot: Uint8Array
  updates: StoredUpdate[]
}

const LAST_SEQ = 999_999_999_999

export interface LoadDocumentTarget {
  docId: string
  upToSeq?: number
}

async function queryUpdates(
  ctx: DbContext,
  householdId: string,
  target: LoadDocumentTarget,
  snapshotSeq: number,
): Promise<StoredUpdate[]> {
  const highSeq = Math.min(target.upToSeq ?? LAST_SEQ, LAST_SEQ)
  if (highSeq <= snapshotSeq) return []
  const low = updateKey(householdId, target.docId, snapshotSeq + 1)
  const high = updateKey(householdId, target.docId, highSeq)
  const items = await queryAll(ctx, {
    KeyConditionExpression: 'pk = :pk AND sk BETWEEN :low AND :high',
    ExpressionAttributeValues: { ':pk': low.pk, ':low': low.sk, ':high': high.sk },
    ConsistentRead: true,
  })
  return items.map((item) => ({
    seq: readNumber(item, 'seq'),
    update: readBytes(item, 'update'),
  }))
}

async function readSnapshot(
  snapshots: SnapshotStore,
  householdId: string,
  docId: string,
  snapshotSeq: number,
): Promise<Uint8Array> {
  if (snapshotSeq === 0) return new Uint8Array(0)
  const bytes = await snapshots.read({ householdId, docId, snapshotSeq })
  if (bytes === null) throw new AppError('INTERNAL', { issue: 'snapshot_missing', snapshotSeq })
  return bytes
}

export async function loadDocumentState(
  ctx: DbContext,
  householdId: string,
  target: LoadDocumentTarget,
  snapshots: SnapshotStore = createDynamoSnapshotStore(ctx),
): Promise<DocumentState> {
  const meta = await getDocumentMeta(ctx, householdId, target.docId)
  if (meta === null) return { seq: 0, snapshotSeq: 0, snapshot: new Uint8Array(0), updates: [] }
  const [updates, snapshot] = await Promise.all([
    queryUpdates(ctx, householdId, target, meta.snapshotSeq),
    readSnapshot(snapshots, householdId, target.docId, meta.snapshotSeq),
  ])
  return { seq: meta.seq, snapshotSeq: meta.snapshotSeq, snapshot, updates }
}
