import type { Invite } from '@family-hub/core'
import type { DbContext } from '../client/db-context'
import { inviteKey } from '../keys/invite-key'
import { readInviteByKey } from './read-invite-by-key'

export async function getInvite(
  ctx: DbContext,
  householdId: string,
  inviteId: string,
): Promise<Invite | null> {
  return readInviteByKey(ctx, inviteKey(householdId, inviteId))
}
