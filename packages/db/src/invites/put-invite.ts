import { PutCommand } from '@aws-sdk/lib-dynamodb'
import type { Invite } from '@family-hub/core'
import type { DbContext } from '../client/db-context'
import { toInviteItem } from './invite-item'

export async function putFoundInvite(
  ctx: DbContext,
  householdId: null,
  invite: Invite,
): Promise<void> {
  await ctx.client.send(
    new PutCommand({
      TableName: ctx.tableName,
      Item: toInviteItem({ ...invite, kind: 'found', householdId, createdBy: null }),
      ConditionExpression: 'attribute_not_exists(pk)',
    }),
  )
}
