import type { Invite } from '@family-hub/core'
import type { DbContext } from '../client/db-context'
import { inviteItemKey } from './invite-item'
import { readInviteByKey } from './read-invite-by-key'

export function rereadInvite(
  ctx: DbContext,
  householdId: string | null,
  source: Invite,
): Promise<Invite | null> {
  return readInviteByKey(ctx, inviteItemKey({ ...source, householdId }))
}
