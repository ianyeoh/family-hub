import { ScanCommand } from '@aws-sdk/lib-dynamodb'
import type { DbContext } from '../client/db-context'
import { DOCUMENT_SORT_PREFIX, documentTargetOf } from '../keys/document-key'

export interface DocumentTarget {
  householdId: string
  docId: string
}

export async function listDocumentTargets(ctx: DbContext): Promise<DocumentTarget[]> {
  const targets: DocumentTarget[] = []
  let startKey: Record<string, unknown> | undefined
  do {
    const page = await ctx.client.send(
      new ScanCommand({
        TableName: ctx.tableName,
        FilterExpression: 'begins_with(sk, :doc)',
        ExpressionAttributeValues: { ':doc': DOCUMENT_SORT_PREFIX },
        ProjectionExpression: 'pk, sk',
        ExclusiveStartKey: startKey,
      }),
    )
    for (const item of page.Items ?? []) {
      targets.push(documentTargetOf({ pk: String(item['pk']), sk: String(item['sk']) }))
    }
    startKey = page.LastEvaluatedKey
  } while (startKey !== undefined)
  return targets
}
