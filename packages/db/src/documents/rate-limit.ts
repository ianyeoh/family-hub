import { ConditionalCheckFailedException } from '@aws-sdk/client-dynamodb'
import { UpdateCommand } from '@aws-sdk/lib-dynamodb'
import { AppError } from '@family-hub/core'
import type { DbContext } from '../client/db-context'
import { rateLimitKey } from '../keys/rate-limit-key'

const RATE_ITEM_TTL_SECONDS = 120
const NON_DIGITS = /\D/g
const MINUTE_LENGTH = 16

export interface RateLimitInput {
  principalId: string
  now: string
  limit: number
}

export async function enforceRateLimit(
  ctx: DbContext,
  householdId: string,
  { principalId, now, limit }: RateLimitInput,
): Promise<void> {
  const minute = now.slice(0, MINUTE_LENGTH).replace(NON_DIGITS, '')
  const expiresAt = Math.floor(Date.parse(now) / 1000) + RATE_ITEM_TTL_SECONDS
  await ctx.client
    .send(
      new UpdateCommand({
        TableName: ctx.tableName,
        Key: rateLimitKey(householdId, principalId, minute),
        UpdateExpression: 'ADD #count :one SET #ttl = :expiresAt',
        ConditionExpression: 'attribute_not_exists(#count) OR #count < :limit',
        ExpressionAttributeNames: { '#count': 'count', '#ttl': 'ttl' },
        ExpressionAttributeValues: { ':one': 1, ':expiresAt': expiresAt, ':limit': limit },
      }),
    )
    .catch((error: unknown) => {
      if (error instanceof ConditionalCheckFailedException) throw new AppError('RATE_LIMITED')
      throw error
    })
}
