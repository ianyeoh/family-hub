import { ConditionalCheckFailedException } from '@aws-sdk/client-dynamodb'
import { GetCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb'
import { isInviteExpired, type Invite } from '@family-hub/core'
import type { DbContext } from '../client/db-context'
import { liveInviteKey } from '../keys/live-invite-key'
import type { TransactItem } from './revoke-items'

const MILLISECONDS = 1000
const LIVE_GRACE_SECONDS = 3600

export interface LiveInvite {
  inviteId: string | null
  ttl: number
}

export async function readLiveInvite(
  ctx: DbContext,
  householdId: string,
): Promise<LiveInvite | null> {
  const result = await ctx.client.send(
    new GetCommand({
      TableName: ctx.tableName,
      Key: liveInviteKey(householdId),
      ConsistentRead: true,
    }),
  )
  const item = result.Item
  if (item === undefined) return null
  return {
    inviteId: typeof item.inviteId === 'string' ? item.inviteId : null,
    ttl: typeof item.ttl === 'number' ? item.ttl : 0,
  }
}

export function liveTtl(expiresAt: string): number {
  return Math.floor(Date.parse(expiresAt) / MILLISECONDS) + LIVE_GRACE_SECONDS
}

export function isLiveItemStale(live: LiveInvite, named: Invite | null, now: string): boolean {
  if (live.inviteId === null || live.ttl <= Math.floor(Date.parse(now) / MILLISECONDS)) return true
  if (named === null || named.status === 'used' || named.status === 'revoked') return true
  return isInviteExpired(named.expiresAt, now)
}

export function liveClearItem(ctx: DbContext, householdId: string, inviteId: string): TransactItem {
  return {
    Update: {
      TableName: ctx.tableName,
      Key: liveInviteKey(householdId),
      UpdateExpression: 'REMOVE inviteId',
      ConditionExpression: 'inviteId = :id',
      ExpressionAttributeValues: { ':id': inviteId },
    },
  }
}

export async function clearLiveIfNames(
  ctx: DbContext,
  householdId: string,
  inviteId: string,
): Promise<void> {
  const { Update } = liveClearItem(ctx, householdId, inviteId)
  if (Update === undefined) return
  await ctx.client.send(new UpdateCommand(Update)).catch((error: unknown) => {
    if (!(error instanceof ConditionalCheckFailedException)) throw error
  })
}
