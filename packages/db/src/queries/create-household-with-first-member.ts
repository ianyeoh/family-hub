import { TransactWriteCommand } from '@aws-sdk/lib-dynamodb'
import { TransactionCanceledException } from '@aws-sdk/client-dynamodb'
import { AppError, type Household, type Member, type Profile } from '@family-hub/core'
import type { DbContext } from '../client/db-context'
import { householdKey } from '../keys/household-key'
import { memberKey } from '../keys/member-key'
import { profileKey } from '../keys/profile-key'
import { userLockKey } from '../keys/user-lock-key'
import {
  toHouseholdItem,
  toMemberItem,
  toProfileItem,
  toUserLockItem,
} from '../mappers/item-builders'

export interface CreateHouseholdInput {
  household: Household
  member: Member
  profile: Profile
}

const LOCK_INDEX = 3
const NOT_EXISTS = 'attribute_not_exists(pk)'

function rejectInconsistentInput({ household, member, profile }: CreateHouseholdInput): string {
  const consistent =
    member.userId !== null &&
    member.householdId === household.id &&
    profile.memberId === member.id &&
    !profile.hasPin
  if (member.userId === null || !consistent) {
    throw new AppError('VALIDATION_FAILED', [{ path: 'input', issue: 'inconsistent' }])
  }
  return member.userId
}

function translateCancellation(error: unknown): never {
  if (!(error instanceof TransactionCanceledException)) throw error
  const failed = (error.CancellationReasons ?? []).map(
    (reason) => reason.Code === 'ConditionalCheckFailed',
  )
  throw new AppError(failed[LOCK_INDEX] === true ? 'HOUSEHOLD_EXISTS' : 'CONFLICT')
}

export async function createHouseholdWithFirstMember(
  ctx: DbContext,
  input: CreateHouseholdInput,
): Promise<void> {
  const userId = rejectInconsistentInput(input)
  const { household, member, profile } = input
  const items = [
    { ...householdKey(household.id), ...toHouseholdItem(household) },
    { ...memberKey(household.id, member.id), ...toMemberItem(member) },
    {
      ...profileKey(household.id, profile.memberId),
      ...toProfileItem(household.id, profile, household.createdAt),
    },
    { ...userLockKey(userId), ...toUserLockItem(userId, household.id, household.createdAt) },
  ]
  const command = new TransactWriteCommand({
    TransactItems: items.map((Item) => ({
      Put: { TableName: ctx.tableName, Item, ConditionExpression: NOT_EXISTS },
    })),
  })
  await ctx.client.send(command).catch(translateCancellation)
}
