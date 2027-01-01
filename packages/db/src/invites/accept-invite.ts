import { TransactWriteCommand } from '@aws-sdk/lib-dynamodb'
import { AppError, type Invite, type Member, type Profile } from '@family-hub/core'
import type { DbContext } from '../client/db-context'
import { memberKey } from '../keys/member-key'
import { profileKey } from '../keys/profile-key'
import { userLockKey } from '../keys/user-lock-key'
import { toMemberItem, toProfileItem, toUserLockItem } from '../mappers/item-builders'
import { cancelledReasons } from './cancellation'
import { inviteItemKey } from './invite-item'
import { liveClearItem, readLiveInvite } from './live-invite'
import type { TransactItem } from './revoke-items'

export interface AcceptInput {
  invite: Invite
  member: Member
  profile: Profile
  sub: string
  now: string
}

const LOCK_INDEX = 2

function usedItem(ctx: DbContext, { invite, member, sub, now }: AcceptInput): TransactItem {
  const claimed = invite.status === 'claimed'
  return {
    Update: {
      TableName: ctx.tableName,
      Key: inviteItemKey(invite),
      UpdateExpression:
        'SET #status = :used, usedBy = :member, updatedAt = :now REMOVE gsi2pk, gsi2sk',
      ConditionExpression: claimed
        ? '#status = :claimed AND claimedAt = :claimedAt AND claimantSub = :sub AND expiresAt > :now'
        : '#status = :open AND expiresAt > :now',
      ExpressionAttributeNames: { '#status': 'status' },
      ExpressionAttributeValues: {
        ':used': 'used',
        ':member': member.id,
        ':now': now,
        ...(claimed
          ? { ':claimed': 'claimed', ':claimedAt': invite.claimedAt, ':sub': sub }
          : { ':open': 'open' }),
      },
    },
  }
}

function putItem(ctx: DbContext, key: object, item: object, condition = true): TransactItem {
  return {
    Put: {
      TableName: ctx.tableName,
      Item: { ...key, ...item },
      ...(condition ? { ConditionExpression: 'attribute_not_exists(pk)' } : {}),
    },
  }
}

export async function acceptInvite(ctx: DbContext, input: AcceptInput): Promise<boolean> {
  const { invite, member, profile, sub, now } = input
  const householdId = member.householdId
  const live = await readLiveInvite(ctx, householdId)
  const items: TransactItem[] = [
    putItem(ctx, memberKey(householdId, member.id), toMemberItem(member)),
    putItem(
      ctx,
      profileKey(householdId, profile.memberId),
      toProfileItem(householdId, profile, now),
    ),
    putItem(ctx, userLockKey(sub), toUserLockItem(sub, householdId, now)),
    usedItem(ctx, input),
    ...(live?.inviteId === invite.id ? [liveClearItem(ctx, householdId, invite.id)] : []),
  ]
  return ctx.client
    .send(new TransactWriteCommand({ TransactItems: items }))
    .then(() => true)
    .catch((error: unknown) => {
      const reasons = cancelledReasons(error)
      if (reasons === null) throw error
      if (reasons[LOCK_INDEX] === true) throw new AppError('HOUSEHOLD_EXISTS')
      return false
    })
}
