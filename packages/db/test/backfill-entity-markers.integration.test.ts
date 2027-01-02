import { PutCommand, QueryCommand } from '@aws-sdk/lib-dynamodb'
import {
  CALENDAR_DOC_ID,
  createSharedDocument,
  toEventId,
  toListItemId,
  toMemberId,
  type DocumentChange,
  type SharedDocument,
} from '@family-hub/core'
import { buildCalendarEvent, buildListItem } from '@family-hub/core/testing'
import { describe, expect, it } from 'vitest'
import {
  appendDocumentUpdate,
  backfillEntityMarkers,
  createDbContext,
  entityMarkerKey,
  householdPartition,
  type DbContext,
} from '../src/index'
import { StoreUnavailableError } from '../src/client/retry-transient'
import { resolveEndpoint } from './endpoint'
import { BY, CLIENT, NOW, putList } from './document-fixtures'
import { createTestTable } from './create-test-table'
import { newHouseholdId, newListId } from './test-ids'

const ctx = await createTestTable()

function openDocument(docId: string): ReturnType<typeof createSharedDocument> {
  return createSharedDocument({
    docId,
    clock: { now: () => NOW },
    actor: { memberId: toMemberId(BY), clientId: CLIENT },
  })
}

async function store(
  householdId: string,
  target: string | SharedDocument,
  changes: DocumentChange[],
): Promise<void> {
  const document = typeof target === 'string' ? openDocument(target) : target
  const docId = typeof target === 'string' ? target : CALENDAR_DOC_ID
  for (const change of changes) {
    await appendDocumentUpdate(ctx, householdId, {
      docId,
      update: document.applyLocalChange(change),
      by: BY,
      clientId: CLIENT,
      at: NOW,
      newRanges: [],
    })
  }
}

const createEvent = (id: string): DocumentChange => ({
  kind: 'event.create',
  event: buildCalendarEvent({ id: toEventId(id) }),
})

const deleteEvent = (id: string): DocumentChange => ({
  kind: 'event.delete',
  eventId: toEventId(id),
})

const createItem = (id: string): DocumentChange => ({
  kind: 'item.create',
  item: buildListItem({ id: toListItemId(id) }),
})

async function markerSortKeys(householdId: string): Promise<string[]> {
  const result = await ctx.client.send(
    new QueryCommand({
      TableName: ctx.tableName,
      KeyConditionExpression: 'pk = :pk AND begins_with(sk, :prefix)',
      ExpressionAttributeValues: { ':pk': householdPartition(householdId), ':prefix': 'ENT#' },
      ConsistentRead: true,
    }),
  )
  return (result.Items ?? []).map((item) => String(item['sk'])).sort()
}

const EVENT_A = 'evt_01HZX3K9M2Q7R8S5T6V0W1XY2A'
const EVENT_B = 'evt_01HZX3K9M2Q7R8S5T6V0W1XY2B'
const ITEM_A = 'itm_01HZX3K9M2Q7R8S5T6V0W1XY2A'

describe('backfillEntityMarkers', () => {
  it('lists what it would write on a dry run and writes nothing', async () => {
    const householdId = newHouseholdId()
    await store(householdId, 'cal', [createEvent(EVENT_A), createEvent(EVENT_B)])

    const report = await backfillEntityMarkers(ctx, { apply: false })

    const own = report.documents.filter((entry) => entry.householdId === householdId)
    expect(own).toEqual([
      { householdId, docId: 'cal', entities: 2, existing: 0, missing: [EVENT_A, EVENT_B] },
    ])
    expect(report.apply).toBe(false)
    expect(report.written).toBe(0)
    expect(await markerSortKeys(householdId)).toEqual([])
  })

  it('writes a marker for every event and item of a document with none', async () => {
    const householdId = newHouseholdId()
    const listId = newListId()
    await putList(ctx, householdId, listId)
    await store(householdId, 'cal', [createEvent(EVENT_A)])
    await store(householdId, listId, [createItem(ITEM_A)])

    await backfillEntityMarkers(ctx, { apply: true })

    expect(await markerSortKeys(householdId)).toEqual(
      [
        entityMarkerKey(householdId, 'cal', EVENT_A).sk,
        entityMarkerKey(householdId, listId, ITEM_A).sk,
      ].sort(),
    )
  })

  it('writes only the missing markers of a partly backfilled document', async () => {
    const householdId = newHouseholdId()
    const document = openDocument('cal')
    await store(householdId, document, [createEvent(EVENT_A), createEvent(EVENT_B)])
    await backfillEntityMarkers(ctx, { apply: true })
    const kept = await markerSortKeys(householdId)
    await store(householdId, document, [createEvent('evt_01HZX3K9M2Q7R8S5T6V0W1XY2C')])

    const report = await backfillEntityMarkers(ctx, { apply: true })

    const own = report.documents.find((entry) => entry.householdId === householdId)
    expect(own).toMatchObject({ entities: 3, existing: 2 })
    expect(own?.missing).toEqual(['evt_01HZX3K9M2Q7R8S5T6V0W1XY2C'])
    const after = await markerSortKeys(householdId)
    expect(after).toHaveLength(3)
    expect(kept.every((key) => after.includes(key))).toBe(true)
  })

  it('writes a marker for a deleted event', async () => {
    const householdId = newHouseholdId()
    await store(householdId, 'cal', [createEvent(EVENT_A), deleteEvent(EVENT_A)])

    await backfillEntityMarkers(ctx, { apply: true })

    expect(await markerSortKeys(householdId)).toEqual([
      entityMarkerKey(householdId, 'cal', EVENT_A).sk,
    ])
  })

  it('writes nothing and reports no change on a repeat run', async () => {
    const householdId = newHouseholdId()
    await store(householdId, 'cal', [createEvent(EVENT_A)])
    const first = await backfillEntityMarkers(ctx, { apply: true })
    const before = await markerSortKeys(householdId)

    const second = await backfillEntityMarkers(ctx, { apply: true })

    expect(first.written).toBeGreaterThanOrEqual(1)
    expect(second.written).toBe(0)
    expect(second.missing).toBe(0)
    expect(await markerSortKeys(householdId)).toEqual(before)
  })

  it('leaves a marker that exists untouched', async () => {
    const householdId = newHouseholdId()
    await store(householdId, 'cal', [createEvent(EVENT_A)])
    await backfillEntityMarkers(ctx, { apply: true })

    const report = await backfillEntityMarkers(ctx, { apply: false })

    const own = report.documents.find((entry) => entry.householdId === householdId)
    expect(own).toEqual({ householdId, docId: 'cal', entities: 1, existing: 1, missing: [] })
  })
})

describe('backfillEntityMarkers when the store misbehaves', () => {
  interface Hooks {
    before?: (commandName: string | undefined, input: unknown) => Promise<void>
    after?: (commandName: string | undefined, input: unknown, output: object) => void
  }

  function withHooks(hooks: Hooks): DbContext {
    const own = createDbContext({
      tableName: ctx.tableName,
      region: 'us-east-1',
      endpoint: resolveEndpoint(),
      credentials: { accessKeyId: 'local', secretAccessKey: 'local' },
    })
    own.client.middlewareStack.add(
      (next, context) =>
        async (args): ReturnType<typeof next> => {
          await hooks.before?.(context.commandName, args.input)
          const result = await next(args)
          hooks.after?.(context.commandName, args.input, result.output)
          return result
        },
      { step: 'initialize', name: 'hooks' },
    )
    return own
  }

  function leaveUnprocessed(input: unknown, output: object): void {
    const items =
      typeof input === 'object' && input !== null && 'RequestItems' in input
        ? input.RequestItems
        : undefined
    const keys: unknown =
      typeof items === 'object' && items !== null ? Reflect.get(items, ctx.tableName) : undefined
    Object.assign(output, { Responses: {}, UnprocessedKeys: { [ctx.tableName]: keys } })
  }

  async function markerItem(householdId: string): Promise<unknown> {
    const found = await ctx.client.send(
      new QueryCommand({
        TableName: ctx.tableName,
        KeyConditionExpression: 'pk = :pk AND sk = :sk',
        ExpressionAttributeValues: {
          ':pk': householdPartition(householdId),
          ':sk': entityMarkerKey(householdId, 'cal', EVENT_A).sk,
        },
        ConsistentRead: true,
      }),
    )
    return found.Items?.[0]
  }

  it('fails the run when a marker write is refused for a reason other than a taken marker', async () => {
    const householdId = newHouseholdId()
    await store(householdId, 'cal', [createEvent(EVENT_A)])
    const refusing = withHooks({
      before: (commandName): Promise<void> => {
        if (commandName !== 'PutItemCommand') return Promise.resolve()
        const denied = new Error('not allowed')
        denied.name = 'AccessDeniedException'
        return Promise.reject(denied)
      },
    })

    await expect(backfillEntityMarkers(refusing, { apply: true })).rejects.toThrow('not allowed')
  })

  it('leaves a marker that appears after the read as it is and does not count it as written', async () => {
    const householdId = newHouseholdId()
    await store(householdId, 'cal', [createEvent(EVENT_A)])
    const racing = withHooks({
      before: async (commandName, input): Promise<void> => {
        const isOwnWrite = JSON.stringify(input).includes(householdId)
        if (commandName !== 'PutItemCommand' || !isOwnWrite) return
        const key = entityMarkerKey(householdId, 'cal', EVENT_A)
        const existing = {
          ...key,
          entity: 'entityMarker',
          entityId: EVENT_A,
          createdByCreate: true,
        }
        await ctx.client.send(new PutCommand({ TableName: ctx.tableName, Item: existing }))
      },
    })

    const report = await backfillEntityMarkers(racing, { apply: true })

    const own = report.documents.find((entry) => entry.householdId === householdId)
    expect(own?.missing).toEqual([EVENT_A])
    expect(report.written).toBe(report.missing - 1)
    expect(await markerItem(householdId)).toMatchObject({ createdByCreate: true })
  })

  it('reads the markers again when the store returns some keys unprocessed', async () => {
    const householdId = newHouseholdId()
    await store(householdId, 'cal', [createEvent(EVENT_A)])
    await backfillEntityMarkers(ctx, { apply: true })
    let firstRead = true
    const throttled = withHooks({
      after: (commandName, input, output): void => {
        if (commandName !== 'BatchGetItemCommand' || !firstRead) return
        firstRead = false
        leaveUnprocessed(input, output)
      },
    })

    const report = await backfillEntityMarkers(throttled, { apply: false })

    const own = report.documents.find((entry) => entry.householdId === householdId)
    expect(own?.missing).toEqual([])
  })

  it('gives up with a store error when keys stay unprocessed', async () => {
    const householdId = newHouseholdId()
    await store(householdId, 'cal', [createEvent(EVENT_A)])
    let reads = 0
    const starved = withHooks({
      after: (commandName, input, output): void => {
        if (commandName !== 'BatchGetItemCommand') return
        reads += 1
        leaveUnprocessed(input, output)
      },
    })

    await expect(backfillEntityMarkers(starved, { apply: false })).rejects.toBeInstanceOf(
      StoreUnavailableError,
    )
    expect(reads).toBeLessThanOrEqual(10)
  })
})
