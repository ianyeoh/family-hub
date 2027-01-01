import type { DbContext } from '../client/db-context'
import { snapshotDocumentPrefix } from '../keys/snapshot-chunk-key'
import { updateKey } from '../keys/update-key'
import { queryAll } from '../queries/query-all'
import { inGroups } from './in-groups'
import { setItemTtl } from './set-item-ttl'

export async function expireCompacted(
  ctx: DbContext,
  target: { householdId: string; docId: string; snapshotSeq: number },
  ttl: number,
): Promise<void> {
  const { householdId, docId, snapshotSeq } = target
  const low = updateKey(householdId, docId, 0)
  const high = updateKey(householdId, docId, snapshotSeq)
  const updates = await queryAll(ctx, {
    KeyConditionExpression: 'pk = :pk AND sk BETWEEN :low AND :high',
    FilterExpression: 'attribute_not_exists(#ttl)',
    ExpressionAttributeNames: { '#ttl': 'ttl' },
    ExpressionAttributeValues: { ':pk': low.pk, ':low': low.sk, ':high': high.sk },
    ConsistentRead: true,
  })
  const prefix = snapshotDocumentPrefix(householdId, docId)
  const chunks = await queryAll(ctx, {
    KeyConditionExpression: 'pk = :pk AND begins_with(sk, :prefix)',
    FilterExpression: 'attribute_not_exists(#ttl) AND snapshotSeq < :current',
    ExpressionAttributeNames: { '#ttl': 'ttl' },
    ExpressionAttributeValues: {
      ':pk': prefix.pk,
      ':prefix': prefix.sk,
      ':current': snapshotSeq,
    },
    ConsistentRead: true,
  })
  await inGroups([...updates, ...chunks], (item) => setItemTtl(ctx, item, ttl))
}
