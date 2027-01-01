import type { TransactWriteCommandInput } from '@aws-sdk/lib-dynamodb'
import type { Invite } from '@family-hub/core'
import type { DbContext } from '../client/db-context'
import { userLockKey } from '../keys/user-lock-key'
import { inviteItemKey } from './invite-item'

export type TransactItem = NonNullable<TransactWriteCommandInput['TransactItems']>[number]

export function revokeItems(ctx: DbContext, invite: Invite, now: string): TransactItem[] {
  const claimed = invite.status === 'claimed'
  const update: TransactItem = {
    Update: {
      TableName: ctx.tableName,
      Key: inviteItemKey(invite),
      UpdateExpression: 'SET #status = :revoked, updatedAt = :now',
      ConditionExpression: claimed
        ? '#status = :claimed AND claimedAt = :claimedAt'
        : '#status = :open',
      ExpressionAttributeNames: { '#status': 'status' },
      ExpressionAttributeValues: {
        ':revoked': 'revoked',
        ':now': now,
        ...(claimed
          ? { ':claimed': 'claimed', ':claimedAt': invite.claimedAt }
          : { ':open': 'open' }),
      },
    },
  }
  if (!claimed || invite.claimantSub === null) return [update]
  return [
    update,
    {
      ConditionCheck: {
        TableName: ctx.tableName,
        Key: userLockKey(invite.claimantSub),
        ConditionExpression: 'attribute_not_exists(pk)',
      },
    },
  ]
}
