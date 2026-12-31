import { QueryCommand, type QueryCommandInput } from '@aws-sdk/lib-dynamodb'
import type { DbContext } from '../client/db-context'
import type { Item } from '../mappers/item-fields'

export async function queryAll(
  ctx: DbContext,
  input: Omit<QueryCommandInput, 'TableName' | 'ExclusiveStartKey'>,
): Promise<Item[]> {
  const items: Item[] = []
  let startKey: Record<string, unknown> | undefined
  do {
    const page = await ctx.client.send(
      new QueryCommand({ ...input, TableName: ctx.tableName, ExclusiveStartKey: startKey }),
    )
    items.push(...(page.Items ?? []))
    startKey = page.LastEvaluatedKey
  } while (startKey !== undefined)
  return items
}
