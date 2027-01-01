import { QueryCommand } from '@aws-sdk/lib-dynamodb'
import type { IdRange, OriginRange } from '@family-hub/core'
import type { DbContext } from '../client/db-context'
import { originRangeKey } from '../keys/origin-range-key'
import { fitsKeyNumber } from '../keys/require-key-part'
import { mapOriginRange } from '../mappers/origin-range-mapper'

function idKey(id: IdRange): string {
  return `${String(id.client)}:${String(id.clock)}`
}

async function findRange(
  ctx: DbContext,
  householdId: string,
  docId: string,
  id: IdRange,
): Promise<OriginRange | null> {
  if (!fitsKeyNumber(id.client) || !fitsKeyNumber(id.clock)) return null
  const high = originRangeKey(householdId, docId, id.client, id.clock)
  const result = await ctx.client.send(
    new QueryCommand({
      TableName: ctx.tableName,
      KeyConditionExpression: 'pk = :pk AND sk BETWEEN :low AND :high',
      ExpressionAttributeValues: {
        ':pk': high.pk,
        ':low': originRangeKey(householdId, docId, id.client, 0).sk,
        ':high': high.sk,
      },
      ScanIndexForward: false,
      Limit: 1,
      ConsistentRead: true,
    }),
  )
  const item = result.Items?.[0]
  return item === undefined ? null : mapOriginRange(item)
}

export async function lookupOriginRanges(
  ctx: DbContext,
  householdId: string,
  target: { docId: string },
  ids: IdRange[],
): Promise<(OriginRange | null)[]> {
  const distinct = new Map<string, Promise<OriginRange | null>>()
  for (const id of ids) {
    if (!distinct.has(idKey(id))) {
      distinct.set(idKey(id), findRange(ctx, householdId, target.docId, id))
    }
  }
  return await Promise.all(ids.map((id) => distinct.get(idKey(id)) ?? Promise.resolve(null)))
}
