import { GetCommand } from '@aws-sdk/lib-dynamodb'
import type { DbContext } from '../client/db-context'
import { userLockKey } from '../keys/user-lock-key'

export async function userHasHousehold(ctx: DbContext, userId: string): Promise<boolean> {
  const result = await ctx.client.send(
    new GetCommand({ TableName: ctx.tableName, Key: userLockKey(userId), ConsistentRead: true }),
  )
  return result.Item !== undefined
}
