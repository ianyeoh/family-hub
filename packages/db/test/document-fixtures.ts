import { PutCommand } from '@aws-sdk/lib-dynamodb'
import type { OriginRange } from '@family-hub/core'
import { buildCalendarEvent } from '@family-hub/core/testing'
import { listKey, type DbContext } from '../src/index'

export const CLIENT = 'cli_01HZX3K9M2Q7R8S5T6V0W1XY2Z'
export const NOW = '2026-01-01T00:00:00.000Z'
export const BY = 'mem_01HZX3K9M2Q7R8S5T6V0W1XY2Z'
const EVENT_ID = buildCalendarEvent().id

export function range(client: number, clock: number, length: number): OriginRange {
  return {
    client,
    clock,
    length,
    fields: Array.from({ length }, (_, index) => (index === 0 ? 'title' : 'notes')),
    eventId: EVENT_ID,
    owner: null,
  }
}

export function appendInput(
  docId: string,
  newRanges: OriginRange[] = [],
): {
  docId: string
  update: Uint8Array
  by: string
  clientId: string
  at: string
  newRanges: OriginRange[]
} {
  return { docId, update: Uint8Array.of(1, 2, 3), by: BY, clientId: CLIENT, at: NOW, newRanges }
}

export async function putList(ctx: DbContext, householdId: string, listId: string): Promise<void> {
  await ctx.client.send(
    new PutCommand({
      TableName: ctx.tableName,
      Item: { ...listKey(householdId, listId), entity: 'list', title: 'Groceries' },
    }),
  )
}
