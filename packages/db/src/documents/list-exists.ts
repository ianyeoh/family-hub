import { GetCommand } from '@aws-sdk/lib-dynamodb'
import type { DbContext } from '../client/db-context'
import { listKey } from '../keys/list-key'

export async function listExists(
  ctx: DbContext,
  householdId: string,
  listId: string,
): Promise<boolean> {
  const result = await ctx.client.send(
    new GetCommand({
      TableName: ctx.tableName,
      Key: listKey(householdId, listId),
      ProjectionExpression: 'pk',
    }),
  )
  return result.Item !== undefined
}
