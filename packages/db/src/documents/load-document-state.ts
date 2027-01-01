import type { DbContext } from '../client/db-context'
import { updateKey } from '../keys/update-key'
import { readBytes, readNumber } from '../mappers/item-fields'
import { queryAll } from '../queries/query-all'
import { getDocumentMeta } from './document-meta'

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

export async function loadDocumentState(
  ctx: DbContext,
  householdId: string,
  target: { docId: string },
): Promise<DocumentState> {
  const meta = await getDocumentMeta(ctx, householdId, target.docId)
  if (meta === null) return { seq: 0, snapshotSeq: 0, snapshot: new Uint8Array(0), updates: [] }
  const low = updateKey(householdId, target.docId, meta.snapshotSeq + 1)
  const high = updateKey(householdId, target.docId, LAST_SEQ)
  const items = await queryAll(ctx, {
    KeyConditionExpression: 'pk = :pk AND sk BETWEEN :low AND :high',
    ExpressionAttributeValues: { ':pk': low.pk, ':low': low.sk, ':high': high.sk },
    ConsistentRead: true,
  })
  return {
    seq: meta.seq,
    snapshotSeq: meta.snapshotSeq,
    snapshot: new Uint8Array(0),
    updates: items.map((item) => ({
      seq: readNumber(item, 'seq'),
      update: readBytes(item, 'update'),
    })),
  }
}
