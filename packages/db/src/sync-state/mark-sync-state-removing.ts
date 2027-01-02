import { UpdateCommand } from '@aws-sdk/lib-dynamodb'
import { AppError } from '@family-hub/core'
import type { DbContext } from '../client/db-context'
import { syncStateKey } from '../keys/sync-keys'

export async function markSyncStateRemoving(
  ctx: DbContext,
  householdId: string,
  connectionId: string,
  remoteCalendarId: string,
): Promise<void> {
  try {
    await ctx.client.send(
      new UpdateCommand({
        TableName: ctx.tableName,
        Key: syncStateKey(householdId, connectionId, remoteCalendarId),
        UpdateExpression: 'SET #status = :removing REMOVE gsi2pk, gsi2sk',
        ConditionExpression: 'attribute_exists(pk)',
        ExpressionAttributeNames: { '#status': 'status' },
        ExpressionAttributeValues: { ':removing': 'removing' },
      }),
    )
  } catch (error) {
    if (error instanceof Error && error.name === 'ConditionalCheckFailedException') {
      throw new AppError('NOT_FOUND')
    }
    throw error
  }
}
