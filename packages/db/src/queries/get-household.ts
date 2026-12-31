import { GetCommand } from '@aws-sdk/lib-dynamodb'
import type { Household } from '@family-hub/core'
import type { DbContext } from '../client/db-context'
import { householdKey } from '../keys/household-key'
import { mapHousehold } from '../mappers/household-mapper'

export async function getHousehold(ctx: DbContext, householdId: string): Promise<Household | null> {
  const result = await ctx.client.send(
    new GetCommand({ TableName: ctx.tableName, Key: householdKey(householdId) }),
  )
  return result.Item === undefined ? null : mapHousehold(result.Item)
}
