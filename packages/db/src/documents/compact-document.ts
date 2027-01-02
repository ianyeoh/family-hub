import { ConditionalCheckFailedException } from '@aws-sdk/client-dynamodb'
import { UpdateCommand } from '@aws-sdk/lib-dynamodb'
import {
  COMPACTION_UPDATE_THRESHOLD,
  UPDATE_TTL_AFTER_COMPACTION_SECONDS,
  type Clock,
} from '@family-hub/core'
import type { DbContext } from '../client/db-context'
import { documentKey } from '../keys/document-key'
import { updateKey } from '../keys/update-key'
import { createDynamoSnapshotStore, type DynamoSnapshotStore } from './dynamo-snapshot-store'
import { expireCompacted } from './expire-compacted'
import { inGroups } from './in-groups'
import { loadDocumentState } from './load-document-state'
import { mergeDocumentState } from './merge-document-state'
import { readStoredIndex, rebuildDocumentIndex } from './rebuild-document-index'
import { setItemTtl } from './set-item-ttl'

export type CompactResult = { compacted: false } | { compacted: true; snapshotSeq: number }

export interface CompactDependencies {
  ctx: DbContext
  clock: Clock
  snapshots?: DynamoSnapshotStore
  writeLog?: (entry: IndexRebuildLog) => void
}

export interface IndexRebuildLog {
  level: 'info'
  code: 'DOC_INDEX_REBUILT'
  householdId: string
  docId: string
  rangesWritten: number
  rangesExpired: number
  elapsedMs: number
}

async function moveSnapshotSeq(
  ctx: DbContext,
  target: { householdId: string; docId: string },
  snapshotSeq: number,
): Promise<boolean> {
  try {
    await ctx.client.send(
      new UpdateCommand({
        TableName: ctx.tableName,
        Key: documentKey(target.householdId, target.docId),
        UpdateExpression: 'SET snapshotSeq = :n',
        ConditionExpression: 'snapshotSeq < :n',
        ExpressionAttributeValues: { ':n': snapshotSeq },
      }),
    )
    return true
  } catch (error) {
    if (error instanceof ConditionalCheckFailedException) return false
    throw error
  }
}

export async function compactDocument(
  target: { householdId: string; docId: string; force?: boolean },
  deps: CompactDependencies,
): Promise<CompactResult> {
  const { ctx, clock } = deps
  const startedAt = performance.now()
  const { householdId, docId, force = false } = target
  const snapshots = deps.snapshots ?? createDynamoSnapshotStore(ctx)
  const state = await loadDocumentState(ctx, householdId, { docId }, snapshots)
  const now = Math.floor(Date.parse(clock.now()) / 1000)
  const ttl = now + UPDATE_TTL_AFTER_COMPACTION_SECONDS
  const threshold = force ? 1 : COMPACTION_UPDATE_THRESHOLD
  if (state.seq - state.snapshotSeq < threshold) {
    if (state.snapshotSeq > 0)
      await expireCompacted(ctx, { householdId, docId, snapshotSeq: state.snapshotSeq }, ttl)
    return { compacted: false }
  }
  const tail = state.updates.filter((stored) => stored.seq <= state.seq)
  const bytes = mergeDocumentState({
    docId,
    snapshot: state.snapshotSeq === 0 ? null : state.snapshot,
    updates: tail.map((stored) => stored.update),
  })
  const [, stored] = await Promise.all([
    snapshots.write({ householdId, docId, snapshotSeq: state.seq, bytes }),
    readStoredIndex(ctx, { householdId, docId }),
  ])
  if (!(await moveSnapshotSeq(ctx, { householdId, docId }, state.seq))) return { compacted: false }
  if (state.snapshotSeq > 0) {
    await snapshots.expire({ householdId, docId, snapshotSeq: state.snapshotSeq }, ttl)
  }
  const [, rebuilt] = await Promise.all([
    inGroups(tail, async (stored) => {
      await setItemTtl(ctx, updateKey(householdId, docId, stored.seq), ttl)
    }),
    rebuildDocumentIndex(ctx, { householdId, docId }, bytes, ttl, stored),
  ])
  deps.writeLog?.({
    level: 'info',
    code: 'DOC_INDEX_REBUILT',
    householdId,
    docId,
    ...rebuilt,
    elapsedMs: Math.round(performance.now() - startedAt),
  })
  return { compacted: true, snapshotSeq: state.seq }
}
