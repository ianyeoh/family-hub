import { describe, expect, it } from 'vitest'
import {
  DynamoDBDocumentClient,
  type QueryCommandOutput,
  type TransactWriteCommandOutput,
} from '@aws-sdk/lib-dynamodb'
import { DynamoDBClient, TransactionCanceledException } from '@aws-sdk/client-dynamodb'
import { toMemberId } from '@family-hub/core'
import { buildHousehold, buildMember } from '@family-hub/core/testing'
import type { DbContext } from '../client/db-context'
import { toMemberItem } from '../mappers/item-builders'
import { setMemberRole } from './change-member-role'

const AT = '2026-03-01T00:00:00.000Z'

function conditionHolds(item: unknown, storedRole: string): boolean {
  const text = JSON.stringify(item)
  return !text.includes('ConditionCheck') || text.includes(`"${storedRole}"`)
}

type FakeOutput = { output: QueryCommandOutput | TransactWriteCommandOutput; response: object }

function respond(
  input: object,
  listed: Record<string, unknown>[],
  storedRole: string,
): Promise<FakeOutput> {
  const items = 'TransactItems' in input ? input.TransactItems : undefined
  if (!Array.isArray(items))
    return Promise.resolve({ output: { Items: listed, $metadata: {} }, response: {} })
  if (items.every((item) => conditionHolds(item, storedRole))) {
    return Promise.resolve({ output: { $metadata: {} }, response: {} })
  }
  return Promise.reject(new TransactionCanceledException({ message: 'cancelled', $metadata: {} }))
}

function contextWith(listed: Record<string, unknown>[], storedRole: string): DbContext {
  const client = DynamoDBDocumentClient.from(new DynamoDBClient({ region: 'us-east-1' }))
  client.middlewareStack.add(
    () =>
      (args): Promise<FakeOutput> =>
        respond(args.input, listed, storedRole),
    {
      step: 'initialize',
      name: 'fakeStore',
    },
  )
  return { client, tableName: 'table' }
}

describe('#299 change member role', () => {
  it('refuses to demote the only admin when the other listed admin is stored as legacy adult', async () => {
    const household = buildHousehold()
    const admin = buildMember({ householdId: household.id, role: 'admin' })
    const legacy = buildMember({
      id: toMemberId('mem_01HZX3K9M2Q7R8S5T6V0W1XY2B'),
      householdId: household.id,
      role: 'admin',
    })
    const ctx = contextWith([toMemberItem(admin), toMemberItem(legacy)], 'adult')

    await expect(
      setMemberRole(ctx, household.id, { memberId: admin.id, role: 'member', at: AT }),
    ).rejects.toMatchObject({ code: 'CONFLICT' })
  })
})
