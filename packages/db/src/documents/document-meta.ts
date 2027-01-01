import { GetCommand } from '@aws-sdk/lib-dynamodb'
import type { DbContext } from '../client/db-context'
import { documentKey } from '../keys/document-key'
import { readNumber, readString } from '../mappers/item-fields'

export interface DocumentMeta {
  seq: number
  snapshotSeq: number
  schemaVersion: number
  updatedAt: string
}

export async function getDocumentMeta(
  ctx: DbContext,
  householdId: string,
  docId: string,
): Promise<DocumentMeta | null> {
  const result = await ctx.client.send(
    new GetCommand({
      TableName: ctx.tableName,
      Key: documentKey(householdId, docId),
      ConsistentRead: true,
    }),
  )
  const item = result.Item
  if (item === undefined) return null
  return {
    seq: readNumber(item, 'seq'),
    snapshotSeq: readNumber(item, 'snapshotSeq'),
    schemaVersion: readNumber(item, 'schemaVersion'),
    updatedAt: readString(item, 'updatedAt'),
  }
}
