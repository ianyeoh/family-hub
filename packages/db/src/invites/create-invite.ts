import { TransactWriteCommand } from '@aws-sdk/lib-dynamodb'
import type { Invite } from '@family-hub/core'
import type { DbContext } from '../client/db-context'
import { inviteKey } from '../keys/invite-key'
import { liveInviteKey } from '../keys/live-invite-key'
import { conflictOnCancel } from './cancellation'
import { toInviteItem } from './invite-item'
import { isLiveItemStale, liveTtl, readLiveInvite, type LiveInvite } from './live-invite'
import { getInvite } from './read-invite'
import { revokeItems, type TransactItem } from './revoke-items'

export interface CreateInviteInput {
  invite: Invite
  now: string
}

export interface CreateInviteResult {
  revokedClaim: Invite | null
}

function liveItem(
  ctx: DbContext,
  householdId: string,
  invite: Invite,
  read: LiveInvite | null,
): TransactItem {
  const ttl = liveTtl(invite.expiresAt)
  if (read === null) {
    return {
      Put: {
        TableName: ctx.tableName,
        Item: {
          ...liveInviteKey(householdId),
          entity: 'liveInvite',
          hhId: householdId,
          inviteId: invite.id,
          ttl,
        },
        ConditionExpression: 'attribute_not_exists(pk)',
      },
    }
  }
  return {
    Update: {
      TableName: ctx.tableName,
      Key: liveInviteKey(householdId),
      UpdateExpression: 'SET inviteId = :id, #ttl = :ttl',
      ConditionExpression:
        read.inviteId === null ? 'attribute_not_exists(inviteId)' : 'inviteId = :read',
      ExpressionAttributeNames: { '#ttl': 'ttl' },
      ExpressionAttributeValues: {
        ':id': invite.id,
        ':ttl': ttl,
        ...(read.inviteId === null ? {} : { ':read': read.inviteId }),
      },
    },
  }
}

function deadNamedCheck(
  ctx: DbContext,
  householdId: string,
  named: string,
  now: string,
): TransactItem {
  return {
    ConditionCheck: {
      TableName: ctx.tableName,
      Key: inviteKey(householdId, named),
      ConditionExpression:
        'attribute_not_exists(pk) OR #status IN (:used, :revoked) OR expiresAt <= :now',
      ExpressionAttributeNames: { '#status': 'status' },
      ExpressionAttributeValues: { ':used': 'used', ':revoked': 'revoked', ':now': now },
    },
  }
}

export async function createInvite(
  ctx: DbContext,
  householdId: string,
  { invite, now }: CreateInviteInput,
): Promise<CreateInviteResult> {
  const live = await readLiveInvite(ctx, householdId)
  const namedId = live?.inviteId ?? null
  const named = namedId === null ? null : await getInvite(ctx, householdId, namedId)
  const stale = live !== null && isLiveItemStale(live, named, now)
  const revoked = live !== null && !stale ? named : null
  const items: TransactItem[] = [
    {
      Put: {
        TableName: ctx.tableName,
        Item: toInviteItem(invite),
        ConditionExpression: 'attribute_not_exists(pk)',
      },
    },
    liveItem(ctx, householdId, invite, live),
    ...(revoked === null ? [] : revokeItems(ctx, revoked, now)),
    ...(stale && namedId !== null ? [deadNamedCheck(ctx, householdId, namedId, now)] : []),
  ]
  await ctx.client.send(new TransactWriteCommand({ TransactItems: items })).catch(conflictOnCancel)
  return { revokedClaim: revoked?.status === 'claimed' ? revoked : null }
}
