import { DynamoDBClient } from '@aws-sdk/client-dynamodb'
import {
  BatchWriteCommand,
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  QueryCommand,
  TransactWriteCommand,
  UpdateCommand,
} from '@aws-sdk/lib-dynamodb'
import { TABLE_NAME_ENV } from './config.ts'
import { docKey, pk, rangePrefix, rangeSk, updatePrefix, updateSk } from './keys.ts'
import { covers, type IdRange } from './ranges.ts'

const client = DynamoDBDocumentClient.from(new DynamoDBClient({}))
export const TableName = process.env[TABLE_NAME_ENV]!

export interface DocMeta {
  seq: number
  snapshotSeq: number
}

export async function getDocMeta(): Promise<DocMeta> {
  const out = await client.send(new GetCommand({ TableName, Key: docKey, ConsistentRead: true }))
  return { seq: out.Item?.seq ?? 0, snapshotSeq: out.Item?.snapshotSeq ?? 0 }
}

export async function lookupRange(clientId: number, clock: number): Promise<IdRange | undefined> {
  const out = await client.send(
    new QueryCommand({
      TableName,
      KeyConditionExpression: 'pk = :pk AND sk BETWEEN :lo AND :hi',
      ExpressionAttributeValues: { ':pk': pk, ':lo': rangeSk(clientId, 0), ':hi': rangeSk(clientId, clock) },
      ScanIndexForward: false,
      Limit: 1,
    }),
  )
  const found = out.Items?.[0] as IdRange | undefined
  return found && covers(found, clock) ? found : undefined
}

export class SeqConflict extends Error {}

export async function appendUpdate(input: { meta: DocMeta; update: Uint8Array; by: string; ranges: IdRange[] }): Promise<number> {
  const next = input.meta.seq + 1
  const rangePuts = input.ranges.map((r) => ({ Put: { TableName, Item: { pk, sk: rangeSk(r.client, r.start), ...r } } }))
  try {
    await client.send(
      new TransactWriteCommand({
        TransactItems: [
          {
            Update: {
              TableName,
              Key: docKey,
              UpdateExpression: 'SET seq = :next, updatedAt = :at',
              ConditionExpression: 'attribute_not_exists(seq) OR seq = :prev',
              ExpressionAttributeValues: { ':next': next, ':prev': input.meta.seq, ':at': Date.now() },
            },
          },
          { Put: { TableName, Item: { pk, sk: updateSk(next), update: input.update, by: input.by, at: Date.now() } } },
          ...rangePuts,
        ],
      }),
    )
  } catch (error) {
    if ((error as Error).name === 'TransactionCanceledException') throw new SeqConflict()
    throw error
  }
  return next
}

export async function queryAll(prefix: string, fromSk?: string): Promise<Record<string, unknown>[]> {
  const items: Record<string, unknown>[] = []
  let key: Record<string, unknown> | undefined
  do {
    const out = await client.send(
      new QueryCommand({
        TableName,
        KeyConditionExpression: 'pk = :pk AND sk BETWEEN :lo AND :hi',
        ExpressionAttributeValues: { ':pk': pk, ':lo': fromSk ?? prefix, ':hi': `${prefix}\uffff` },
        ConsistentRead: true,
        ExclusiveStartKey: key,
      }),
    )
    items.push(...(out.Items ?? []))
    key = out.LastEvaluatedKey
  } while (key)
  return items
}

export async function tailAfter(seq: number): Promise<{ seq: number; update: Uint8Array }[]> {
  const rows = await queryAll(updatePrefix, updateSk(seq + 1))
  return rows.map((r) => ({ seq: Number(String(r.sk).split('#')[2]), update: r.update as Uint8Array }))
}

async function writeBatches(requests: Record<string, unknown>[]): Promise<void> {
  for (let i = 0; i < requests.length; i += 25) {
    let pending: Record<string, unknown>[] | undefined = requests.slice(i, i + 25)
    for (let attempt = 0; pending?.length && attempt < 10; attempt++) {
      const out = await client.send(new BatchWriteCommand({ RequestItems: { [TableName]: pending as never } }))
      pending = out.UnprocessedItems?.[TableName] as Record<string, unknown>[] | undefined
      if (pending?.length) await new Promise((resolve) => setTimeout(resolve, 50 * 2 ** attempt))
    }
    if (pending?.length) throw new Error('UNPROCESSED_ITEMS')
  }
}

export const batchPut = (items: Record<string, unknown>[]) => writeBatches(items.map((Item) => ({ PutRequest: { Item } })))

export const batchDelete = (keys: { pk: string; sk: string }[]) => writeBatches(keys.map((Key) => ({ DeleteRequest: { Key } })))

export async function putItem(Item: Record<string, unknown>): Promise<void> {
  await client.send(new PutCommand({ TableName, Item }))
}

export async function setSnapshotSeq(from: number, to: number): Promise<void> {
  await client.send(
    new UpdateCommand({
      TableName,
      Key: docKey,
      UpdateExpression: 'SET snapshotSeq = :to',
      ConditionExpression: 'snapshotSeq = :from',
      ExpressionAttributeValues: { ':from': from, ':to': to },
    }),
  )
}

export async function setTtl(sk: string, ttl: number): Promise<void> {
  await client.send(new UpdateCommand({ TableName, Key: { pk, sk }, UpdateExpression: 'SET #t = :t', ExpressionAttributeNames: { '#t': 'ttl' }, ExpressionAttributeValues: { ':t': ttl } }))
}
