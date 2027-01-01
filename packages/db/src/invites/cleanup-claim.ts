import type { Invite } from '@family-hub/core'
import type { DbContext } from '../client/db-context'
import { inviteItemKey } from './invite-item'
import { updateIfMatching } from './update-if-matching'

export type CleanupClaimStatus = 'claimed' | 'revoked'

function foundKeys(invite: Pick<Invite, 'kind'>): string {
  return invite.kind === 'found' ? ', gsi1pk, gsi1sk' : ''
}

export function clearClaimKeys(
  ctx: DbContext,
  householdId: string | null,
  source: Invite,
  claim: { status: CleanupClaimStatus; claimedAt: string },
): Promise<boolean> {
  const invite = { ...source, householdId }
  return updateIfMatching(ctx, {
    TableName: ctx.tableName,
    Key: inviteItemKey(invite),
    UpdateExpression: `REMOVE gsi2pk, gsi2sk${foundKeys(invite)}`,
    ConditionExpression: '#status = :status AND claimedAt = :claimedAt',
    ExpressionAttributeNames: { '#status': 'status' },
    ExpressionAttributeValues: { ':status': claim.status, ':claimedAt': claim.claimedAt },
  })
}

export function releasePendingClaim(
  ctx: DbContext,
  householdId: string | null,
  source: Invite,
  claimedAt: string,
): Promise<boolean> {
  const invite = { ...source, householdId }
  return updateIfMatching(ctx, {
    TableName: ctx.tableName,
    Key: inviteItemKey(invite),
    UpdateExpression: `SET #status = :open, updatedAt = :claimedAt REMOVE claimedUsername, claimedAt, claimPending, claimantSub, gsi2pk, gsi2sk${foundKeys(invite)}`,
    ConditionExpression:
      '#status = :claimed AND claimedAt = :claimedAt AND claimPending = :pending',
    ExpressionAttributeNames: { '#status': 'status' },
    ExpressionAttributeValues: {
      ':open': 'open',
      ':claimed': 'claimed',
      ':claimedAt': claimedAt,
      ':pending': true,
    },
  })
}
