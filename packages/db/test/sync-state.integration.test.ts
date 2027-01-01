import { GetCommand } from '@aws-sdk/lib-dynamodb'
import { describe, expect, it } from 'vitest'
import { markSyncStateRemoving, putSyncState, syncStateKey } from '../src/index'
import { createTestTable } from './create-test-table'
import { newConnectionId, newHouseholdId } from './test-ids'

const ctx = await createTestTable()
const CALENDAR = 'home@example.com'

async function readItem(
  householdId: string,
  connectionId: string,
): Promise<Record<string, unknown> | undefined> {
  const result = await ctx.client.send(
    new GetCommand({
      TableName: ctx.tableName,
      Key: syncStateKey(householdId, connectionId, CALENDAR),
    }),
  )
  return result.Item
}

describe('FH-75 putSyncState', () => {
  it('putSyncState writes gsi2pk SYNCDUE#<window> for a pending item', async () => {
    const householdId = newHouseholdId()
    const connectionId = newConnectionId()

    await putSyncState(ctx, householdId, {
      connectionId,
      remoteCalendarId: CALENDAR,
      status: 'pending',
      nextActionAt: '2027-01-01T16:39:10.000Z',
    })

    expect(await readItem(householdId, connectionId)).toMatchObject({
      status: 'pending',
      syncToken: null,
      consecutiveFailures: 0,
      gsi2pk: 'SYNCDUE#202701011635',
      gsi2sk: `HH#${householdId}#${connectionId}`,
    })
  })

  it('writes no due key when the item has no next action', async () => {
    const householdId = newHouseholdId()
    const connectionId = newConnectionId()

    await putSyncState(ctx, householdId, {
      connectionId,
      remoteCalendarId: CALENDAR,
      status: 'active',
      nextActionAt: null,
    })

    const item = await readItem(householdId, connectionId)
    expect(item?.['status']).toBe('active')
    expect(item).not.toHaveProperty('gsi2pk')
  })

  it('refuses a removing item that carries a next action', async () => {
    await expect(
      putSyncState(ctx, newHouseholdId(), {
        connectionId: newConnectionId(),
        remoteCalendarId: CALENDAR,
        status: 'removing',
        nextActionAt: '2027-01-01T16:39:10.000Z',
      }),
    ).rejects.toThrow()
  })
})

describe('FH-75 markSyncStateRemoving', () => {
  it('sets status removing and drops the due key', async () => {
    const householdId = newHouseholdId()
    const connectionId = newConnectionId()
    await putSyncState(ctx, householdId, {
      connectionId,
      remoteCalendarId: CALENDAR,
      status: 'pending',
      nextActionAt: '2027-01-01T16:39:10.000Z',
    })

    await markSyncStateRemoving(ctx, householdId, connectionId, CALENDAR)

    const item = await readItem(householdId, connectionId)
    expect(item?.['status']).toBe('removing')
    expect(item).not.toHaveProperty('gsi2pk')
    expect(item).not.toHaveProperty('gsi2sk')
  })

  it('answers NOT_FOUND and writes nothing when the item does not exist', async () => {
    const householdId = newHouseholdId()
    const connectionId = newConnectionId()

    await expect(
      markSyncStateRemoving(ctx, householdId, connectionId, CALENDAR),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' })
    expect(await readItem(householdId, connectionId)).toBeUndefined()
  })

  it('does not let another household mark the item removing', async () => {
    const householdId = newHouseholdId()
    const connectionId = newConnectionId()
    await putSyncState(ctx, householdId, {
      connectionId,
      remoteCalendarId: CALENDAR,
      status: 'pending',
      nextActionAt: '2027-01-01T16:39:10.000Z',
    })

    await expect(
      markSyncStateRemoving(ctx, newHouseholdId(), connectionId, CALENDAR),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' })
    expect(await readItem(householdId, connectionId)).toMatchObject({
      status: 'pending',
      gsi2pk: 'SYNCDUE#202701011635',
    })
  })
})
