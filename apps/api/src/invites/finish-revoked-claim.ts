import { inviteRef, type Invite } from '@family-hub/core'
import { clearRevokedClaimKeys, type DbContext } from '@family-hub/db'
import type { IdentityProvider } from './identity-provider'

export async function finishRevokedClaim(
  ctx: DbContext,
  identity: IdentityProvider,
  claim: Invite | null,
): Promise<boolean> {
  if (claim === null || claim.claimedUsername === null || claim.claimedAt === null) return true
  if (claim.claimantSub === null) return true
  try {
    const user = await identity.getUser(claim.claimedUsername)
    const matches =
      user !== null && user.inviteRef === inviteRef(claim) && user.sub === claim.claimantSub
    if (matches) await identity.deleteUser(claim.claimedUsername)
    if (user !== null && !matches) return true
    return await clearRevokedClaimKeys(ctx, claim.householdId, claim, claim.claimedAt)
  } catch {
    return false
  }
}
