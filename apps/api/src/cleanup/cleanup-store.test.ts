import { DynamoDBClient } from '@aws-sdk/client-dynamodb'
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb'
import { foundInviteKey, inviteKey, userLockKey, type DbContext } from '@family-hub/db'
import { describe, expect, it } from 'vitest'
import { buildClaim } from '../testing/fake-cleanup-store'
import { createCleanupStore } from './cleanup-store'

function recordingContext(item?: Record<string, unknown>): {
  ctx: DbContext
  inputs: unknown[]
} {
  const inputs: unknown[] = []
  const client = DynamoDBDocumentClient.from(
    new DynamoDBClient({
      region: 'us-east-1',
      credentials: { accessKeyId: 'x', secretAccessKey: 'x' },
    }),
  )
  client.middlewareStack.add(
    () =>
      (
        args,
      ): Promise<{
        output: { $metadata: object; Item?: Record<string, unknown> | undefined }
        response: object
      }> => {
        inputs.push(args.input)
        return Promise.resolve({ output: { $metadata: {}, Item: item }, response: {} })
      },
    { step: 'initialize', name: 'recordInput' },
  )
  return { ctx: { client, tableName: 'table' }, inputs }
}

describe('createCleanupStore', () => {
  it('re-reads a member invite by primary key with ConsistentRead', async () => {
    const { ctx, inputs } = recordingContext()
    const invite = buildClaim()

    await createCleanupStore(ctx).reread(invite)

    expect(inputs).toEqual([
      {
        TableName: 'table',
        Key: inviteKey(invite.householdId ?? '', invite.id),
        ConsistentRead: true,
      },
    ])
  })

  it('re-reads a found invite by its token hash key with ConsistentRead', async () => {
    const { ctx, inputs } = recordingContext()
    const invite = buildClaim({ kind: 'found', householdId: null })

    await createCleanupStore(ctx).reread(invite)

    expect(inputs).toEqual([
      { TableName: 'table', Key: foundInviteKey(invite.tokenHash), ConsistentRead: true },
    ])
  })

  it('answers null when the invite item is gone', async () => {
    const { ctx } = recordingContext()

    expect(await createCleanupStore(ctx).reread(buildClaim())).toBeNull()
  })

  it('reads the login lock with ConsistentRead', async () => {
    const { ctx, inputs } = recordingContext({ pk: 'USER#x' })

    const found = await createCleanupStore(ctx).hasHousehold('3f1d6a2e-4c5b-4d7e-8f90-a1b2c3d4e5f6')

    expect(found).toBe(true)
    expect(inputs).toEqual([
      {
        TableName: 'table',
        Key: userLockKey('3f1d6a2e-4c5b-4d7e-8f90-a1b2c3d4e5f6'),
        ConsistentRead: true,
      },
    ])
  })
})
