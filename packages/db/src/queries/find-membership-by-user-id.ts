import type { HouseholdId, MemberId, Role } from '@family-hub/core'
import type { DbContext } from '../client/db-context'
import { userIndexPartition } from '../keys/user-index-key'
import { mapMember } from '../mappers/member-mapper'
import { GSI1_NAME } from '../table/table-definition'
import { queryAll } from './query-all'

export interface Membership {
  householdId: HouseholdId
  memberId: MemberId
  role: Role
}

export async function findMembershipByUserId(
  ctx: DbContext,
  userId: string,
): Promise<Membership | null> {
  const items = await queryAll(ctx, {
    IndexName: GSI1_NAME,
    KeyConditionExpression: 'gsi1pk = :pk',
    ExpressionAttributeValues: { ':pk': userIndexPartition(userId) },
  })
  const active = items.map((item) => mapMember(item)).find((member) => member.removedAt === null)
  return active === undefined
    ? null
    : { householdId: active.householdId, memberId: active.id, role: active.role }
}
