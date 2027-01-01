import type { Invite } from '@family-hub/core'
import {
  clearClaimKeys,
  listCleanupFoundInvites,
  listCleanupMemberInvites,
  listHouseholdIds,
  releasePendingClaim,
  rereadInvite,
  userHasHousehold,
  type CleanupClaimStatus,
  type DbContext,
} from '@family-hub/db'

export const FOUND_SCOPE = 'found'

export interface CleanupStore {
  listHouseholdIds(): Promise<string[]>
  listClaims(scope: string): Promise<Invite[]>
  reread(invite: Invite): Promise<Invite | null>
  hasHousehold(sub: string): Promise<boolean>
  clearKeys(invite: Invite, status: CleanupClaimStatus, claimedAt: string): Promise<boolean>
  release(invite: Invite, claimedAt: string): Promise<boolean>
}

export function createCleanupStore(ctx: DbContext): CleanupStore {
  return {
    listHouseholdIds: () => listHouseholdIds(ctx),
    listClaims: (scope) =>
      scope === FOUND_SCOPE ? listCleanupFoundInvites(ctx) : listCleanupMemberInvites(ctx, scope),
    reread: (invite) => rereadInvite(ctx, invite.householdId, invite),
    hasHousehold: (sub) => userHasHousehold(ctx, sub),
    clearKeys: (invite, status, claimedAt) =>
      clearClaimKeys(ctx, invite.householdId, invite, { status, claimedAt }),
    release: (invite, claimedAt) => releasePendingClaim(ctx, invite.householdId, invite, claimedAt),
  }
}
