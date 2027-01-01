import { GetCommand } from '@aws-sdk/lib-dynamodb'
import type { Invite } from '@family-hub/core'
import type { DbContext } from '../client/db-context'
import type { ItemKey } from '../keys/household-key'
import { inviteKey } from '../keys/invite-key'
import { mapInvite } from './invite-item'

export async function readInviteByKey(ctx: DbContext, key: ItemKey): Promise<Invite | null> {
  const result = await ctx.client.send(
    new GetCommand({ TableName: ctx.tableName, Key: key, ConsistentRead: true }),
  )
  return result.Item === undefined ? null : mapInvite(result.Item)
}

export async function getInvite(
  ctx: DbContext,
  householdId: string,
  inviteId: string,
): Promise<Invite | null> {
  return readInviteByKey(ctx, inviteKey(householdId, inviteId))
}
