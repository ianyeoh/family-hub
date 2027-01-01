import { ConditionalCheckFailedException } from '@aws-sdk/client-dynamodb'
import { UpdateCommand } from '@aws-sdk/lib-dynamodb'
import { AppError, type Invite } from '@family-hub/core'
import type { DbContext } from '../client/db-context'
import { cleanupInviteIndexKey, FOUND_CLEANUP_SCOPE } from '../keys/cleanup-invite-index-key'
import { foundInviteClaimantIndexKey } from '../keys/found-invite-key'
import { inviteItemKey } from './invite-item'

export interface ClaimInput {
  username: string
  now: string
}

async function updateIfMatching(
  ctx: DbContext,
  input: ConstructorParameters<typeof UpdateCommand>[0],
): Promise<boolean> {
  return ctx.client
    .send(new UpdateCommand(input))
    .then(() => true)
    .catch((error: unknown) => {
      if (error instanceof ConditionalCheckFailedException) return false
      throw error
    })
}

export async function claimInvite(
  ctx: DbContext,
  householdId: string | null,
  source: Invite,
  input: ClaimInput,
): Promise<void> {
  const invite = { ...source, householdId }
  const scope = invite.kind === 'found' ? FOUND_CLEANUP_SCOPE : (householdId ?? '')
  const cleanup = cleanupInviteIndexKey(
    scope,
    input.now,
    invite.kind === 'found' ? invite.tokenHash : invite.id,
  )
  const login = invite.kind === 'found' ? foundInviteClaimantIndexKey(input.username) : {}
  const values = { ...cleanup, ...login }
  const assignments = Object.keys(values).map((name) => `${name} = :${name}`)
  const claimed = await updateIfMatching(ctx, {
    TableName: ctx.tableName,
    Key: inviteItemKey(invite),
    UpdateExpression: [
      'SET #status = :claimed, claimedUsername = :username, claimedAt = :now',
      'claimPending = :true, updatedAt = :now',
      ...assignments,
    ].join(', '),
    ConditionExpression: '#status = :open',
    ExpressionAttributeNames: { '#status': 'status' },
    ExpressionAttributeValues: {
      ':open': 'open',
      ':claimed': 'claimed',
      ':username': input.username,
      ':now': input.now,
      ':true': true,
      ...Object.fromEntries(Object.entries(values).map(([name, value]) => [`:${name}`, value])),
    },
  })
  if (!claimed) throw new AppError('INVITE_USED')
}

export function confirmClaim(
  ctx: DbContext,
  householdId: string | null,
  source: Invite,
  claim: { claimedAt: string; sub: string },
): Promise<boolean> {
  const invite = { ...source, householdId }
  return updateIfMatching(ctx, {
    TableName: ctx.tableName,
    Key: inviteItemKey(invite),
    UpdateExpression: 'SET claimantSub = :sub REMOVE claimPending',
    ConditionExpression: '#status = :claimed AND claimedAt = :claimedAt',
    ExpressionAttributeNames: { '#status': 'status' },
    ExpressionAttributeValues: {
      ':claimed': 'claimed',
      ':claimedAt': claim.claimedAt,
      ':sub': claim.sub,
    },
  })
}

export function releaseClaim(
  ctx: DbContext,
  householdId: string | null,
  source: Invite,
  claimedAt: string,
): Promise<boolean> {
  const invite = { ...source, householdId }
  const found = invite.kind === 'found' ? ', gsi1pk, gsi1sk' : ''
  return updateIfMatching(ctx, {
    TableName: ctx.tableName,
    Key: inviteItemKey(invite),
    UpdateExpression: `SET #status = :open, updatedAt = :claimedAt REMOVE claimedUsername, claimedAt, claimPending, claimantSub, gsi2pk, gsi2sk${found}`,
    ConditionExpression: '#status = :claimed AND claimedAt = :claimedAt',
    ExpressionAttributeNames: { '#status': 'status' },
    ExpressionAttributeValues: { ':open': 'open', ':claimed': 'claimed', ':claimedAt': claimedAt },
  })
}

export function clearRevokedClaimKeys(
  ctx: DbContext,
  householdId: string | null,
  source: Invite,
  claimedAt: string,
): Promise<boolean> {
  const invite = { ...source, householdId }
  const found = invite.kind === 'found' ? ', gsi1pk, gsi1sk' : ''
  return updateIfMatching(ctx, {
    TableName: ctx.tableName,
    Key: inviteItemKey(invite),
    UpdateExpression: `REMOVE gsi2pk, gsi2sk${found}`,
    ConditionExpression: '#status = :revoked AND claimedAt = :claimedAt',
    ExpressionAttributeNames: { '#status': 'status' },
    ExpressionAttributeValues: { ':revoked': 'revoked', ':claimedAt': claimedAt },
  })
}
