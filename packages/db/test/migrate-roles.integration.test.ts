import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'
import { GetCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb'
import { describe, expect, it } from 'vitest'
import { memberKey } from '../src/index'
import { createTestTable } from './create-test-table'
import { resolveEndpoint } from './endpoint'
import { seedHousehold } from './seed-household'
import { seedMember } from './seed-member'

const ctx = await createTestTable()
const SCRIPT = resolve(import.meta.dirname, '../../../tools/migrate-roles.mjs')

function run(args: string[] = []): { status: number | null; output: string } {
  const result = spawnSync('node', [SCRIPT, ...args], {
    encoding: 'utf8',
    env: {
      ...process.env,
      FH_TABLE_NAME: ctx.tableName,
      FH_REGION: 'us-east-1',
      FH_DYNAMODB_ENDPOINT: resolveEndpoint(),
      AWS_ACCESS_KEY_ID: 'local',
      AWS_SECRET_ACCESS_KEY: 'local',
    },
  })
  return { status: result.status, output: result.stdout + result.stderr }
}

async function storeRole(householdId: string, memberId: string, role: string): Promise<void> {
  await ctx.client.send(
    new UpdateCommand({
      TableName: ctx.tableName,
      Key: memberKey(householdId, memberId),
      UpdateExpression: 'SET #r = :role',
      ExpressionAttributeNames: { '#r': 'role' },
      ExpressionAttributeValues: { ':role': role },
    }),
  )
}

async function storedRole(householdId: string, memberId: string): Promise<unknown> {
  const result = await ctx.client.send(
    new GetCommand({ TableName: ctx.tableName, Key: memberKey(householdId, memberId) }),
  )
  return result.Item?.['role']
}

describe('tools/migrate-roles.mjs on DynamoDB Local', () => {
  it('prints counts on a dry run, applies the rename and is idempotent', async () => {
    const { household, member } = await seedHousehold(ctx)
    const other = await seedMember(ctx, household, { role: 'member' })
    await storeRole(household.id, member.id, 'adult')
    await storeRole(household.id, other.id, 'child')

    const dry = run()

    expect(dry.status).toBe(0)
    expect(dry.output).toContain('adult -> admin: 1')
    expect(dry.output).toContain('child -> member: 1')
    expect(dry.output).toContain('mode: dry run')
    expect(await storedRole(household.id, member.id)).toBe('adult')
    expect(await storedRole(household.id, other.id)).toBe('child')

    const applied = run(['--apply'])

    expect(applied.status).toBe(0)
    expect(await storedRole(household.id, member.id)).toBe('admin')
    expect(await storedRole(household.id, other.id)).toBe('member')

    const again = run(['--apply'])

    expect(again.status).toBe(0)
    expect(again.output).toContain('nothing to change')
  })

  it('reports a guest row and stops without writing', async () => {
    const { household, member } = await seedHousehold(ctx)
    const guest = await seedMember(ctx, household, { role: 'member' })
    await storeRole(household.id, member.id, 'adult')
    await storeRole(household.id, guest.id, 'guest')

    const result = run(['--apply'])

    expect(result.status).toBe(1)
    expect(result.output).toContain(`blocked guest: ${household.id} ${guest.id}`)
    expect(await storedRole(household.id, member.id)).toBe('adult')
    await storeRole(household.id, guest.id, 'member')
    await storeRole(household.id, member.id, 'admin')
  })

  it('refuses when a household would end with no admin and writes nothing', async () => {
    const { household, member } = await seedHousehold(ctx)
    const other = await seedMember(ctx, household, { role: 'member' })
    await storeRole(household.id, member.id, 'child')
    await storeRole(household.id, other.id, 'adult')
    await ctx.client.send(
      new UpdateCommand({
        TableName: ctx.tableName,
        Key: memberKey(household.id, other.id),
        UpdateExpression: 'SET removedAt = :at',
        ExpressionAttributeValues: { ':at': '2026-02-01T00:00:00.000Z' },
      }),
    )

    const result = run(['--apply'])

    expect(result.status).toBe(1)
    expect(result.output).toContain(`blocked no_admin: ${household.id}`)
    expect(await storedRole(household.id, member.id)).toBe('child')
    expect(await storedRole(household.id, other.id)).toBe('adult')
  })
})
