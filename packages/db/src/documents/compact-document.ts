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
import { inGroups } from './in-groups'
import { loadDocumentState } from './load-document-state'
import { mergeDocumentState } from './merge-document-state'

export type CompactResult = { compacted: false } | { compacted: true; snapshotSeq: number }

export interface CompactDependencies {
  ctx: DbContext
  clock: Clock
  snapshots?: DynamoSnapshotStore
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
  target: { householdId: string; docId: string },
  deps: CompactDependencies,
): Promise<CompactResult> {
  const { ctx, clock } = deps
  const { householdId, docId } = target
  const snapshots = deps.snapshots ?? createDynamoSnapshotStore(ctx)
  const state = await loadDocumentState(ctx, householdId, { docId }, snapshots)
  if (state.seq - state.snapshotSeq < COMPACTION_UPDATE_THRESHOLD) return { compacted: false }
  const tail = state.updates.filter((stored) => stored.seq <= state.seq)
  const bytes = mergeDocumentState({
    docId,
    snapshot: state.snapshotSeq === 0 ? null : state.snapshot,
    updates: tail.map((stored) => stored.update),
  })
  await snapshots.write({ householdId, docId, snapshotSeq: state.seq, bytes })
  if (!(await moveSnapshotSeq(ctx, target, state.seq))) return { compacted: false }
  const ttl = Math.floor(Date.parse(clock.now()) / 1000) + UPDATE_TTL_AFTER_COMPACTION_SECONDS
  if (state.snapshotSeq > 0) {
    await snapshots.expire({ householdId, docId, snapshotSeq: state.snapshotSeq }, ttl)
  }
  await inGroups(tail, async (stored) => {
    await ctx.client.send(
      new UpdateCommand({
        TableName: ctx.tableName,
        Key: updateKey(householdId, docId, stored.seq),
        UpdateExpression: 'SET #ttl = :ttl',
        ExpressionAttributeNames: { '#ttl': 'ttl' },
        ExpressionAttributeValues: { ':ttl': ttl },
      }),
    )
  })
  return { compacted: true, snapshotSeq: state.seq }
}
