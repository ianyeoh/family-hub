import { PutCommand } from '@aws-sdk/lib-dynamodb'
import { AppError } from '@family-hub/core'
import type { DbContext } from '../client/db-context'
import { syncDueKey, syncStateKey } from '../keys/sync-keys'

export type SyncStateStatus = 'pending' | 'active' | 'removing'

export interface PutSyncStateInput {
  connectionId: string
  remoteCalendarId: string
  status: SyncStateStatus
  nextActionAt: string | null
}

export async function putSyncState(
  ctx: DbContext,
  householdId: string,
  input: PutSyncStateInput,
): Promise<void> {
  const { connectionId, remoteCalendarId, status, nextActionAt } = input
  if (status === 'removing' && nextActionAt !== null) {
    throw new AppError('VALIDATION_FAILED', [{ path: 'nextActionAt', issue: 'removing_not_due' }])
  }
  const due = nextActionAt === null ? {} : syncDueKey(householdId, connectionId, nextActionAt)
  await ctx.client.send(
    new PutCommand({
      TableName: ctx.tableName,
      Item: {
        ...syncStateKey(householdId, connectionId, remoteCalendarId),
        ...due,
        status,
        syncToken: null,
        consecutiveFailures: 0,
      },
    }),
  )
}
