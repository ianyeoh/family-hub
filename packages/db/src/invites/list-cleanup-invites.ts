import type { Invite } from '@family-hub/core'
import type { DbContext } from '../client/db-context'
import { cleanupInvitePartition, FOUND_CLEANUP_SCOPE } from '../keys/cleanup-invite-index-key'
import { queryAll } from '../queries/query-all'
import { mapInvite } from './invite-item'

async function listCleanup(ctx: DbContext, scope: string): Promise<Invite[]> {
  const items = await queryAll(ctx, {
    IndexName: 'gsi2',
    KeyConditionExpression: 'gsi2pk = :pk',
    ExpressionAttributeValues: { ':pk': cleanupInvitePartition(scope) },
  })
  return items.map((item) => mapInvite(item))
}

export function listCleanupFoundInvites(ctx: DbContext): Promise<Invite[]> {
  return listCleanup(ctx, FOUND_CLEANUP_SCOPE)
}

export function listCleanupMemberInvites(ctx: DbContext, householdId: string): Promise<Invite[]> {
  return listCleanup(ctx, householdId)
}
