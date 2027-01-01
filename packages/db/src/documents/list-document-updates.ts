import { QueryCommand } from '@aws-sdk/lib-dynamodb'
import { CATCH_UP_PAGE_MAX_BYTES } from '@family-hub/core'
import type { DbContext } from '../client/db-context'
import { updateKey } from '../keys/update-key'
import { readBytes, readNumber } from '../mappers/item-fields'
import type { StoredUpdate } from './load-document-state'

export interface ListDocumentUpdatesInput {
  docId: string
  afterSeq: number
  limit: number
  maxBytes?: number
}

const LAST_SEQ = 999_999_999_999

function base64Size(bytes: Uint8Array): number {
  return Math.ceil(bytes.byteLength / 3) * 4
}

export async function listDocumentUpdates(
  ctx: DbContext,
  householdId: string,
  input: ListDocumentUpdatesInput,
): Promise<StoredUpdate[]> {
  const { docId, afterSeq, limit, maxBytes = CATCH_UP_PAGE_MAX_BYTES } = input
  const low = updateKey(householdId, docId, afterSeq + 1)
  const high = updateKey(householdId, docId, LAST_SEQ)
  const updates: StoredUpdate[] = []
  let bytes = 0
  let startKey: Record<string, unknown> | undefined
  do {
    const page = await ctx.client.send(
      new QueryCommand({
        TableName: ctx.tableName,
        KeyConditionExpression: 'pk = :pk AND sk BETWEEN :low AND :high',
        ExpressionAttributeValues: { ':pk': low.pk, ':low': low.sk, ':high': high.sk },
        ConsistentRead: true,
        Limit: limit - updates.length,
        ExclusiveStartKey: startKey,
      }),
    )
    for (const item of page.Items ?? []) {
      const update = readBytes(item, 'update')
      const size = base64Size(update)
      if (updates.length > 0 && bytes + size > maxBytes) return updates
      bytes += size
      updates.push({ seq: readNumber(item, 'seq'), update })
    }
    startKey = page.LastEvaluatedKey
  } while (startKey !== undefined && updates.length < limit)
  return updates
}
