import { BatchWriteCommand } from '@aws-sdk/lib-dynamodb'
import { buildLiveRanges, knownClocks, type OriginRange } from '@family-hub/core'
import type { DbContext } from '../client/db-context'
import { originRangeKey, originRangePrefix } from '../keys/origin-range-key'
import { mapOriginRange, toOriginRangeItem } from '../mappers/origin-range-mapper'
import type { Item } from '../mappers/item-fields'
import { queryAll } from '../queries/query-all'
import { inGroups } from './in-groups'
import { setItemTtl } from './set-item-ttl'

const BATCH_SIZE = 25
const MAX_ATTEMPTS = 6
const RETRY_DELAY_MS = 50

export interface IndexRebuild {
  rangesWritten: number
  rangesExpired: number
}

type WriteRequests = NonNullable<ConstructorParameters<typeof BatchWriteCommand>[0]['RequestItems']>

function isSame(left: OriginRange, right: OriginRange): boolean {
  return (
    left.client === right.client &&
    left.clock === right.clock &&
    left.length === right.length &&
    left.eventId === right.eventId &&
    left.owner === right.owner &&
    left.fields.length === right.fields.length &&
    left.fields.every((field, index) => field === right.fields[index])
  )
}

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

export async function rebuildDocumentIndex(
  ctx: DbContext,
  target: { householdId: string; docId: string },
  state: Uint8Array,
  ttl: number,
): Promise<IndexRebuild> {
  const prefix = originRangePrefix(target.householdId, target.docId)
  const stored = await queryAll(ctx, {
    KeyConditionExpression: 'pk = :pk AND begins_with(sk, :prefix)',
    ExpressionAttributeValues: {
      ':pk': prefix.pk,
      ':prefix': prefix.sk,
    },
    ConsistentRead: true,
  })
  const current = new Map<string, { item: Item; range: OriginRange }>()
  for (const item of stored) current.set(String(item['sk']), { item, range: mapOriginRange(item) })
  const live = buildLiveRanges(
    state,
    [...current.values()].map((entry) => entry.range),
  )
  const liveKeys = new Set<string>()
  const missing: OriginRange[] = []
  for (const range of live) {
    const key = originRangeKey(target.householdId, target.docId, range.client, range.clock).sk
    liveKeys.add(key)
    const found = current.get(key)
    if (!found || found.item['ttl'] !== undefined || !isSame(found.range, range)) {
      missing.push(range)
    }
  }
  const known = knownClocks(state)
  const replaced = [...current.entries()].filter(
    ([key, { item, range }]) =>
      !liveKeys.has(key) &&
      item['ttl'] === undefined &&
      range.clock + range.length <= (known.get(range.client) ?? 0),
  )
  await writeRanges(ctx, target, missing)
  await inGroups(replaced, ([, { item }]) => setItemTtl(ctx, item, ttl))
  return { rangesWritten: missing.length, rangesExpired: replaced.length }
}
