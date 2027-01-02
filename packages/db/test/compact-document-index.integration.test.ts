import { PutCommand } from '@aws-sdk/lib-dynamodb'
import { UPDATE_TTL_AFTER_COMPACTION_SECONDS } from '@family-hub/core'
import { buildCalendarEvent, openCopy } from '@family-hub/core/testing'
import { afterEach, describe, expect, it } from 'vitest'
import { compactDocument, originRangeKey } from '../src/index'
import { toOriginRangeItem } from '../src/mappers/origin-range-mapper'
import { watchBatches } from './batch-watch'
import { appendEvents } from './compaction-fixtures'
import { createTestTable } from './create-test-table'
import { NOW, range } from './document-fixtures'
import {
  appendChange,
  checkAgainstIndex,
  indexItems,
  seedCalendar,
  withoutTtl,
} from './index-fixtures'
import { newHouseholdId } from './test-ids'

const ctx = await createTestTable()
const logs: object[] = []
const deps = {
  ctx,
  clock: { now: (): string => NOW },
  writeLog: (entry: object): void => {
    logs.push(entry)
  },
}
const EXPECTED_TTL = Date.parse(NOW) / 1000 + UPDATE_TTL_AFTER_COMPACTION_SECONDS

function covered(items: object[]): number {
  return items.reduce((sum, item) => sum + Number(Reflect.get(item, 'length')), 0)
}

afterEach(() => {
  logs.length = 0
})

describe('compactDocument index rebuild', () => {
  it('adds no range that already exists', async () => {
    const householdId = newHouseholdId()
    await seedCalendar(ctx, householdId, 200)
    const before = await indexItems(ctx, householdId)

    await compactDocument({ householdId, docId: 'cal' }, deps)

    expect(await indexItems(ctx, householdId)).toEqual(before)
    expect(logs).toEqual([
      expect.objectContaining({ level: 'info', rangesWritten: 0, rangesExpired: 0 }),
    ])
  })

  it('sets ttl on ranges of replaced values', async () => {
    const householdId = newHouseholdId()
    await seedCalendar(ctx, householdId, 1, 199)

    await compactDocument({ householdId, docId: 'cal' }, deps)

    const expired = (await indexItems(ctx, householdId)).filter((item) => item['ttl'] !== undefined)
    expect(expired).toHaveLength(198)
    expect(expired.every((item) => item['ttl'] === EXPECTED_TTL)).toBe(true)
    expect(logs).toEqual([expect.objectContaining({ rangesExpired: 198 })])
  })

  it('keeps ranges of live values without ttl', async () => {
    const householdId = newHouseholdId()
    const liveBefore = covered((await seedCalendar(ctx, newHouseholdId(), 1)).ranges)
    await seedCalendar(ctx, householdId, 1, 199)

    await compactDocument({ householdId, docId: 'cal' }, deps)

    const live = withoutTtl(await indexItems(ctx, householdId))
    expect(covered(live)).toBeGreaterThanOrEqual(liveBefore)
    expect(live).toHaveLength(2)
  })

  it('keeps ranges beyond the compacted state untouched', async () => {
    const householdId = newHouseholdId()
    await seedCalendar(ctx, householdId, 200)
    const late = originRangeKey(householdId, 'cal', 4_000_000_000, 5)
    await ctx.client.send(
      new PutCommand({
        TableName: ctx.tableName,
        Item: { ...late, ...toOriginRangeItem(householdId, 'cal', range(4_000_000_000, 5, 1)) },
      }),
    )

    await compactDocument({ householdId, docId: 'cal' }, deps)

    const items = await indexItems(ctx, householdId)
    expect(items.find((item) => item['sk'] === late.sk)?.['ttl']).toBeUndefined()
  })

  it('retries unprocessed items', async () => {
    const householdId = newHouseholdId()
    await appendEvents(ctx, householdId, 200)
    const watch = watchBatches(ctx, 10)

    await compactDocument({ householdId, docId: 'cal' }, deps)
    watch.stop()

    expect(watch.sizes.length).toBeGreaterThan(8)
    expect(await indexItems(ctx, householdId)).toHaveLength(200)
  })

  it('writes no more than 25 items per batch', async () => {
    const householdId = newHouseholdId()
    await appendEvents(ctx, householdId, 200)
    const watch = watchBatches(ctx, null)

    await compactDocument({ householdId, docId: 'cal' }, deps)
    watch.stop()

    expect(Math.max(...watch.sizes)).toBe(25)
    expect(watch.sizes).toHaveLength(8)
  })

  it('a validation after compaction accepts an edit of a live value and refuses an unknown origin', async () => {
    const householdId = newHouseholdId()
    const { document, ids } = await seedCalendar(ctx, householdId, 1, 199)
    await compactDocument({ householdId, docId: 'cal' }, deps)
    const eventId = ids[0]
    if (eventId === undefined) throw new Error('no event')

    const edit = document.applyLocalChange({ kind: 'event.edit', eventId, fields: { notes: 'n' } })
    const stranger = openCopy('cal', 'cli_stranger')
    stranger.applyLocalChange({ kind: 'event.create', event: buildCalendarEvent() })
    const foreign = stranger.applyLocalChange({
      kind: 'event.edit',
      eventId: buildCalendarEvent().id,
      fields: { notes: 'x' },
    })

    expect((await checkAgainstIndex(ctx, householdId, edit)).ok).toBe(true)
    expect(await checkAgainstIndex(ctx, householdId, foreign)).toEqual({
      ok: false,
      reason: 'unknown_origin',
    })
  })

  it('appends after compaction against the rebuilt index', async () => {
    const householdId = newHouseholdId()
    const { document, ids } = await seedCalendar(ctx, householdId, 1, 199)
    await compactDocument({ householdId, docId: 'cal' }, deps)
    const eventId = ids[0]
    if (eventId === undefined) throw new Error('no event')

    await appendChange(ctx, householdId, document, {
      kind: 'event.edit',
      eventId,
      fields: { title: 'after' },
    })

    expect(withoutTtl(await indexItems(ctx, householdId))).toHaveLength(3)
  })

  it('logs the counts and no event content', async () => {
    const householdId = newHouseholdId()
    await seedCalendar(ctx, householdId, 200)

    await compactDocument({ householdId, docId: 'cal' }, deps)

    const [entry] = logs
    expect(Object.keys(entry ?? {}).sort()).toEqual(
      [
        'code',
        'docId',
        'elapsedMs',
        'householdId',
        'level',
        'rangesExpired',
        'rangesWritten',
      ].sort(),
    )
    expect(Number.isInteger(Reflect.get(entry ?? {}, 'elapsedMs'))).toBe(true)
  })
})
