import { GetCommand } from '@aws-sdk/lib-dynamodb'
import type { Member } from '@family-hub/core'
import type { DbContext } from '../client/db-context'
import { memberKey } from '../keys/member-key'
import { mapMember } from '../mappers/member-mapper'

export async function getMember(
  ctx: DbContext,
  householdId: string,
  memberId: string,
): Promise<Member | null> {
  const result = await ctx.client.send(
    new GetCommand({ TableName: ctx.tableName, Key: memberKey(householdId, memberId) }),
  )
  return result.Item === undefined ? null : mapMember(result.Item)
}
