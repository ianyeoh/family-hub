import { GetCommand } from '@aws-sdk/lib-dynamodb'
import { updateKey, type DbContext } from '@family-hub/db'

export async function streamEventFor(
  db: DbContext,
  householdId: string,
  docId: string,
  seq: number,
): Promise<unknown> {
  const { pk, sk } = updateKey(householdId, docId, seq)
  const result = await db.client.send(
    new GetCommand({ TableName: db.tableName, Key: { pk, sk }, ConsistentRead: true }),
  )
  const item = result.Item
  if (item === undefined) throw new Error(`no update ${String(seq)}`)
  const by: unknown = item['by']
  const update: unknown = item['update']
  if (!(update instanceof Uint8Array)) throw new Error('update is not bytes')
  return {
    Records: [
      {
        eventName: 'INSERT',
        dynamodb: {
          Keys: { pk: { S: pk }, sk: { S: sk } },
          NewImage: {
            hhId: { S: householdId },
            docId: { S: docId },
            seq: { N: String(seq) },
            update: { B: Buffer.from(update).toString('base64') },
            clientId: { S: String(item['clientId']) },
            by: typeof by === 'string' ? { S: by } : { NULL: true },
            at: { S: String(item['at']) },
          },
        },
      },
    ],
  }
}
