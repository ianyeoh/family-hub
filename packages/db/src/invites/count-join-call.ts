import { ConditionalCheckFailedException } from '@aws-sdk/client-dynamodb'
import { UpdateCommand } from '@aws-sdk/lib-dynamodb'
import { AppError, JOIN_CALLS_PER_HOUR, type Invite } from '@family-hub/core'
import type { DbContext } from '../client/db-context'
import { joinRateLimitKey } from '../keys/join-rate-limit-key'

const TTL_SECONDS = 2 * 3600
const HOUR_LENGTH = 13
const NON_DIGITS = /\D/g
const MILLISECONDS = 1000

export async function countJoinCall(
  ctx: DbContext,
  householdId: string | null,
  invite: Pick<Invite, 'tokenHash'>,
  now: string,
): Promise<void> {
  const hour = now.slice(0, HOUR_LENGTH).replace(NON_DIGITS, '')
  await ctx.client
    .send(
      new UpdateCommand({
        TableName: ctx.tableName,
        Key: joinRateLimitKey(householdId, invite.tokenHash, hour),
        UpdateExpression: 'ADD #count :one SET #ttl = :expiresAt, entity = :entity',
        ConditionExpression: 'attribute_not_exists(#count) OR #count < :limit',
        ExpressionAttributeNames: { '#count': 'count', '#ttl': 'ttl' },
        ExpressionAttributeValues: {
          ':one': 1,
          ':limit': JOIN_CALLS_PER_HOUR,
          ':entity': 'joinRateLimit',
          ':expiresAt': Math.floor(Date.parse(now) / MILLISECONDS) + TTL_SECONDS,
        },
      }),
    )
    .catch((error: unknown) => {
      if (error instanceof ConditionalCheckFailedException) throw new AppError('RATE_LIMITED')
      throw error
    })
}
