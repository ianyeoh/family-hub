import { BatchWriteCommand } from '@aws-sdk/lib-dynamodb'
import { buildLiveRanges, knownClocks, type OriginRange } from '@family-hub/core'
import type { DbContext } from '../client/db-context'
import { originRangeKey, originRangePrefix } from '../keys/origin-range-key'
import { mapOriginRange, toOriginRangeItem } from '../mappers/origin-range-mapper'
import { queryAll } from '../queries/query-all'
import { inGroups } from './in-groups'
import { planIndexWrites, type StoredIndex } from './plan-index-writes'
import { setItemTtl } from './set-item-ttl'

const BATCH_SIZE = 25
const MAX_ATTEMPTS = 6
const RETRY_DELAY_MS = 50

export interface IndexRebuild {
  rangesWritten: number
  rangesExpired: number
}

type WriteRequests = NonNullable<ConstructorParameters<typeof BatchWriteCommand>[0]['RequestItems']>

async function writeBatch(ctx: DbContext, requests: WriteRequests[string]): Promise<void> {
  let pending = requests
  for (let attempt = 0; pending.length > 0; attempt += 1) {
    if (attempt === MAX_ATTEMPTS) throw new Error('INDEX_BATCH_UNPROCESSED')
    if (attempt > 0) await new Promise((done) => setTimeout(done, RETRY_DELAY_MS * attempt))
    const result = await ctx.client.send(
      new BatchWriteCommand({ RequestItems: { [ctx.tableName]: pending } }),
    )
    pending = result.UnprocessedItems?.[ctx.tableName] ?? []
  }
}

async function writeRanges(
  ctx: DbContext,
  target: { householdId: string; docId: string },
  ranges: OriginRange[],
): Promise<void> {
  const batches: WriteRequests[string][] = []
  for (let start = 0; start < ranges.length; start += BATCH_SIZE) {
    batches.push(
      ranges.slice(start, start + BATCH_SIZE).map((range) => ({
        PutRequest: {
          Item: {
            ...originRangeKey(target.householdId, target.docId, range.client, range.clock),
            ...toOriginRangeItem(target.householdId, target.docId, range),
          },
        },
      })),
    )
  }
  await inGroups(batches, (batch) => writeBatch(ctx, batch))
}

export async function readStoredIndex(
  ctx: DbContext,
  target: { householdId: string; docId: string },
): Promise<StoredIndex> {
  const prefix = originRangePrefix(target.householdId, target.docId)
  const stored = await queryAll(ctx, {
    KeyConditionExpression: 'pk = :pk AND begins_with(sk, :prefix)',
    ExpressionAttributeValues: {
      ':pk': prefix.pk,
      ':prefix': prefix.sk,
    },
    ConsistentRead: true,
  })
  const current: StoredIndex = new Map()
  for (const item of stored) current.set(String(item['sk']), { item, range: mapOriginRange(item) })
  return current
}

export async function rebuildDocumentIndex(
  ctx: DbContext,
  target: { householdId: string; docId: string },
  state: Uint8Array,
  ttl: number,
  current: StoredIndex,
): Promise<IndexRebuild> {
  const live = buildLiveRanges(
    state,
    [...current.values()].map((entry) => entry.range),
  )
  const { toWrite, keptKeys } = planIndexWrites(target, current, live)
  const known = knownClocks(state)
  const replaced = [...current.entries()].filter(
    ([key, { item, range }]) =>
      !keptKeys.has(key) &&
      item['ttl'] === undefined &&
      range.clock + range.length <= (known.get(range.client) ?? 0),
  )
  await Promise.all([
    writeRanges(ctx, target, toWrite),
    inGroups(replaced, ([, { item }]) => setItemTtl(ctx, item, ttl)),
  ])
  return { rangesWritten: toWrite.length, rangesExpired: replaced.length }
}
