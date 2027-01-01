import { PutCommand } from '@aws-sdk/lib-dynamodb'
import { toHouseholdId, toMemberId, type Role } from '@family-hub/core'
import { buildHousehold, buildMember, buildProfile } from '@family-hub/core/testing'
import {
  createHouseholdWithFirstMember,
  memberKey,
  userIndexKey,
  type DbContext,
} from '@family-hub/db'
import { newId } from '../testing/new-id'

export interface HouseholdWorld {
  householdId: string
  memberIds: Partial<Record<Role, string>>
  tokens: Partial<Record<Role, string>>
}

export interface TwoHouseholds {
  a: HouseholdWorld
  b: HouseholdWorld
  nobodyToken: string
  householdAIds: string[]
}

const NOW = '2026-01-01T00:00:00.000Z'

export function tokenFor(sub: string): string {
  return `test-token-${sub}`
}

async function addMember(
  db: DbContext,
  householdId: string,
  userId: string,
  role: Role,
): Promise<string> {
  const memberId = newId('mem')
  await db.client.send(
    new PutCommand({
      TableName: db.tableName,
      Item: {
        ...memberKey(householdId, memberId),
        ...userIndexKey(userId, householdId),
        entity: 'member',
        hhId: householdId,
        memberId,
        userId,
        role,
        createdAt: NOW,
        updatedAt: NOW,
        removedAt: null,
      },
    }),
  )
  return memberId
}

async function seedHousehold(db: DbContext, adultUserId: string): Promise<HouseholdWorld> {
  const household = buildHousehold({ id: toHouseholdId(newId('hh')) })
  const member = buildMember({
    id: toMemberId(newId('mem')),
    householdId: household.id,
    userId: adultUserId,
    role: 'adult',
  })
  await createHouseholdWithFirstMember(db, {
    household,
    member,
    profile: buildProfile({ memberId: member.id }),
  })
  return {
    householdId: household.id,
    memberIds: { adult: member.id },
    tokens: { adult: tokenFor(adultUserId) },
  }
}

export async function seedTwoHouseholds(db: DbContext): Promise<TwoHouseholds> {
  const a = await seedHousehold(db, 'a-adult')
  for (const role of ['child', 'guest'] as const) {
    a.memberIds[role] = await addMember(db, a.householdId, `a-${role}`, role)
    a.tokens[role] = tokenFor(`a-${role}`)
  }
  const b = await seedHousehold(db, 'b-adult')
  const householdAIds = [a.householdId, ...Object.values(a.memberIds)]
  return { a, b, nobodyToken: tokenFor('nobody'), householdAIds }
}
