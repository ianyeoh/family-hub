import type { DbContext } from '../client/db-context'
import { HOUSEHOLDS_PARTITION } from '../keys/household-index-key'
import { queryAll } from '../queries/query-all'

const HOUSEHOLD_PREFIX = 'HH#'

export async function listHouseholdIds(ctx: DbContext): Promise<string[]> {
  const items = await queryAll(ctx, {
    IndexName: 'gsi2',
    KeyConditionExpression: 'gsi2pk = :pk',
    ExpressionAttributeValues: { ':pk': HOUSEHOLDS_PARTITION },
    ProjectionExpression: 'gsi2sk',
  })
  return items.flatMap((item) =>
    typeof item.gsi2sk === 'string' ? [item.gsi2sk.slice(HOUSEHOLD_PREFIX.length)] : [],
  )
}
