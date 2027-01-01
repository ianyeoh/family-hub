import { gunzipSync, gzipSync } from 'node:zlib'
import { PutCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb'
import type { DbContext } from '../client/db-context'
import { snapshotChunkKey } from '../keys/snapshot-chunk-key'
import { readBytes } from '../mappers/item-fields'
import { queryAll } from '../queries/query-all'
import { inGroups } from './in-groups'
import type { SnapshotAddress, SnapshotStore } from './snapshot-store'

export const SNAPSHOT_CHUNK_BYTES = 300_000
const MAX_CHUNKS = 1000

export interface DynamoSnapshotStore extends SnapshotStore {
  expire(address: SnapshotAddress, ttl: number): Promise<void>
}

function chunksOf(bytes: Uint8Array): Uint8Array[] {
  const chunks: Uint8Array[] = []
  for (let offset = 0; offset < bytes.byteLength; offset += SNAPSHOT_CHUNK_BYTES) {
    chunks.push(bytes.subarray(offset, offset + SNAPSHOT_CHUNK_BYTES))
  }
  return chunks
}

function chunkKeyRange(address: SnapshotAddress): { low: string; high: string; pk: string } {
  const low = snapshotChunkKey({ ...address, chunk: 0 })
  const high = snapshotChunkKey({ ...address, chunk: MAX_CHUNKS - 1 })
  return { pk: low.pk, low: low.sk, high: high.sk }
}

async function readChunkItems(
  ctx: DbContext,
  address: SnapshotAddress,
): Promise<Record<string, unknown>[]> {
  const { pk, low, high } = chunkKeyRange(address)
  return await queryAll(ctx, {
    KeyConditionExpression: 'pk = :pk AND sk BETWEEN :low AND :high',
    ExpressionAttributeValues: { ':pk': pk, ':low': low, ':high': high },
    ConsistentRead: true,
  })
}

async function putChunk(
  ctx: DbContext,
  address: SnapshotAddress,
  chunk: number,
  data: Uint8Array,
): Promise<void> {
  await ctx.client.send(
    new PutCommand({
      TableName: ctx.tableName,
      Item: {
        ...snapshotChunkKey({ ...address, chunk }),
        entity: 'docSnapshot',
        hhId: address.householdId,
        docId: address.docId,
        snapshotSeq: address.snapshotSeq,
        chunk,
        data,
      },
    }),
  )
}

export function createDynamoSnapshotStore(ctx: DbContext): DynamoSnapshotStore {
  return {
    read: async (address): Promise<Uint8Array | null> => {
      const items = await readChunkItems(ctx, address)
      if (items.length === 0) return null
      const joined = Buffer.concat(items.map((item) => readBytes(item, 'data')))
      return new Uint8Array(gunzipSync(joined))
    },
    write: async ({ bytes, ...address }): Promise<void> => {
      const chunks = chunksOf(new Uint8Array(gzipSync(bytes)))
      const numbered = chunks.map((data, chunk) => ({ data, chunk }))
      await inGroups(numbered, ({ data, chunk }) => putChunk(ctx, address, chunk, data))
    },
    expire: async (address, ttl): Promise<void> => {
      const items = await readChunkItems(ctx, address)
      await inGroups(items, async (item) => {
        await ctx.client.send(
          new UpdateCommand({
            TableName: ctx.tableName,
            Key: { pk: item['pk'], sk: item['sk'] },
            UpdateExpression: 'SET #ttl = :ttl',
            ExpressionAttributeNames: { '#ttl': 'ttl' },
            ExpressionAttributeValues: { ':ttl': ttl },
          }),
        )
      })
    },
  }
}
