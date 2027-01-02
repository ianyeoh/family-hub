import { TransactWriteCommand, type TransactWriteCommandInput } from '@aws-sdk/lib-dynamodb'
import { TransactionCanceledException } from '@aws-sdk/client-dynamodb'
import { AppError, type IsoInstant, type Member, type Role } from '@family-hub/core'
import type { DbContext } from '../client/db-context'
import { householdPartition } from '../keys/household-key'
import { memberKey, memberSortKeyPrefix } from '../keys/member-key'
import { mapMember } from '../mappers/member-mapper'
import { queryAll } from './query-all'

export interface SetMemberRoleInput {
  memberId: string
  role: Role
  at: IsoInstant
}

export interface RemoveMemberInput {
  memberId: string
  at: IsoInstant
}

type Items = NonNullable<TransactWriteCommandInput['TransactItems']>

const ATTEMPTS = 5
const ACTIVE = 'attribute_exists(pk) AND removedAt = :none'
const ACTIVE_ADMIN = '#r IN (:admin, :legacyAdmin) AND removedAt = :none'
const VALUES = { ':none': null, ':admin': 'admin', ':legacyAdmin': 'adult' }

async function activeMembers(ctx: DbContext, householdId: string): Promise<Member[]> {
  const items = await queryAll(ctx, {
    KeyConditionExpression: 'pk = :pk AND begins_with(sk, :prefix)',
    ExpressionAttributeValues: {
      ':pk': householdPartition(householdId),
      ':prefix': memberSortKeyPrefix(),
    },
  })
  return items.map((item) => mapMember(item)).filter((member) => member.removedAt === null)
}

function requireLogin(target: Member, role: Role): void {
  if (role === 'admin' && target.userId === null) {
    throw new AppError('VALIDATION_FAILED', [{ path: 'memberId', issue: 'login_required' }])
  }
}

function itemsFor(
  ctx: DbContext,
  target: Member,
  update: { expression: string; values: Record<string, unknown>; names?: Record<string, string> },
  keepAdmin: Member | null,
): Items {
  const items: Items = [
    {
      Update: {
        TableName: ctx.tableName,
        Key: memberKey(target.householdId, target.id),
        UpdateExpression: update.expression,
        ConditionExpression: ACTIVE,
        ...(update.names === undefined ? {} : { ExpressionAttributeNames: update.names }),
        ExpressionAttributeValues: { ':none': null, ...update.values },
      },
    },
  ]
  if (keepAdmin !== null) {
    items.push({
      ConditionCheck: {
        TableName: ctx.tableName,
        Key: memberKey(keepAdmin.householdId, keepAdmin.id),
        ConditionExpression: ACTIVE_ADMIN,
        ExpressionAttributeNames: { '#r': 'role' },
        ExpressionAttributeValues: VALUES,
      },
    })
  }
  return items
}

async function guardedChange(
  ctx: DbContext,
  scope: { householdId: string; memberId: string; leavesAdmin: boolean },
  build: (target: Member) => { expression: string; values: Record<string, unknown> },
  check: (target: Member) => void,
): Promise<void> {
  for (let attempt = 0; attempt < ATTEMPTS; attempt += 1) {
    const members = await activeMembers(ctx, scope.householdId)
    const target = members.find((member) => member.id === scope.memberId)
    if (target === undefined) throw new AppError('NOT_FOUND')
    check(target)
    const others = members.filter((member) => member.id !== target.id && member.role === 'admin')
    const needsAdmin = target.role === 'admin' && scope.leavesAdmin
    if (needsAdmin && others.length === 0) throw new AppError('LAST_ADMIN')
    const keepAdmin = needsAdmin ? (others[0] ?? null) : null
    const command = new TransactWriteCommand({
      TransactItems: itemsFor(ctx, target, build(target), keepAdmin),
    })
    const done = await ctx.client.send(command).then(
      () => true,
      (error: unknown) => {
        if (error instanceof TransactionCanceledException) return false
        throw error
      },
    )
    if (done) return
  }
  throw new AppError('CONFLICT')
}

export async function setMemberRole(
  ctx: DbContext,
  householdId: string,
  input: SetMemberRoleInput,
): Promise<void> {
  await guardedChange(
    ctx,
    { householdId, memberId: input.memberId, leavesAdmin: input.role !== 'admin' },
    () => ({
      expression: 'SET #r = :role, updatedAt = :at',
      names: { '#r': 'role' },
      values: { ':role': input.role, ':at': input.at },
    }),
    (target) => {
      requireLogin(target, input.role)
    },
  )
}

export async function removeMember(
  ctx: DbContext,
  householdId: string,
  input: RemoveMemberInput,
): Promise<void> {
  await guardedChange(
    ctx,
    { householdId, memberId: input.memberId, leavesAdmin: true },
    () => ({
      expression: 'SET removedAt = :at, updatedAt = :at',
      values: { ':at': input.at },
    }),
    () => undefined,
  )
}
