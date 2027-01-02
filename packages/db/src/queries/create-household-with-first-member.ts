import { TransactWriteCommand } from '@aws-sdk/lib-dynamodb'
import { TransactionCanceledException } from '@aws-sdk/client-dynamodb'
import { AppError, type Household, type Invite, type Member, type Profile } from '@family-hub/core'
import type { DbContext } from '../client/db-context'
import type { TransactItem } from '../invites/revoke-items'
import { householdKey } from '../keys/household-key'
import { householdIndexKey } from '../keys/household-index-key'
import { inviteItemKey } from '../invites/invite-item'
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
  invite: Invite
}

const LOCK_INDEX = 3
const INVITE_INDEX = 5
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
  if (failed[LOCK_INDEX] === true) throw new AppError('HOUSEHOLD_EXISTS')
  throw new AppError(failed[INVITE_INDEX] === true ? 'INVITE_CONFLICT' : 'CONFLICT')
}

function usedInviteItem(
  ctx: DbContext,
  { invite, member, household }: CreateHouseholdInput,
): { Update: NonNullable<TransactItem['Update']> } {
  return {
    Update: {
      TableName: ctx.tableName,
      Key: inviteItemKey(invite),
      UpdateExpression:
        'SET #status = :used, usedBy = :member, updatedAt = :now REMOVE gsi1pk, gsi1sk, gsi2pk, gsi2sk',
      ConditionExpression:
        '#status = :claimed AND claimedAt = :claimedAt AND claimantSub = :sub AND expiresAt > :now',
      ExpressionAttributeNames: { '#status': 'status' },
      ExpressionAttributeValues: {
        ':used': 'used',
        ':claimed': 'claimed',
        ':member': member.id,
        ':now': household.createdAt,
        ':claimedAt': invite.claimedAt,
        ':sub': member.userId,
      },
    },
  }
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
  const marker = {
    ...householdIndexKey(household.id),
    entity: 'household-index',
    hhId: household.id,
  }
  const command = new TransactWriteCommand({
    TransactItems: [
      ...[...items, marker].map((Item) => ({
        Put: { TableName: ctx.tableName, Item, ConditionExpression: NOT_EXISTS },
      })),
      usedInviteItem(ctx, input),
    ],
  })
  await ctx.client.send(command).catch(translateCancellation)
}
