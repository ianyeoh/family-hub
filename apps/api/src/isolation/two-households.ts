import { PutCommand } from '@aws-sdk/lib-dynamodb'
import { toHouseholdId, toInviteId, toMemberId, type Role } from '@family-hub/core'
import { buildHousehold, buildMember, buildProfile } from '@family-hub/core/testing'
import {
  createHouseholdWithFirstMember,
  createInvite,
  listKey,
  memberKey,
  userIndexKey,
  type DbContext,
} from '@family-hub/db'
import { hashInviteToken } from '../invites/invite-secrets'
import { newId } from '../testing/new-id'
import { seedClaimedFound } from '../testing/seed-claimed-found'

export interface HouseholdWorld {
  householdId: string
  listId: string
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

export const SEEDED_LIST_ID = 'lst_01HZX3K9M2Q7R8S5T6V0W1XY2Z'
export const SEEDED_INVITE_ID = 'inv_01HZX3K9M2Q7R8S5T6V0W1XY2Z'
export const SEEDED_INVITE_TOKEN = 'I'.repeat(43)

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

async function addList(db: DbContext, householdId: string, listId: string): Promise<void> {
  await db.client.send(
    new PutCommand({
      TableName: db.tableName,
      Item: {
        ...listKey(householdId, listId),
        entity: 'list',
        hhId: householdId,
        listId,
        title: 'Groceries',
        kind: 'todo',
        archived: false,
        openItemCount: 0,
        createdAt: NOW,
        updatedAt: NOW,
      },
    }),
  )
}

export async function seedHousehold(
  db: DbContext,
  adultUserId: string,
  listId: string = newId('lst'),
): Promise<HouseholdWorld> {
  const household = buildHousehold({ id: toHouseholdId(newId('hh')) })
  const member = buildMember({
    id: toMemberId(newId('mem')),
    householdId: household.id,
    userId: adultUserId,
    role: 'adult',
  })
  const invite = await seedClaimedFound(db, `found${adultUserId}`, adultUserId)
  await createHouseholdWithFirstMember(db, {
    household,
    member,
    profile: buildProfile({ memberId: member.id }),
    invite,
  })
  await addList(db, household.id, listId)
  return {
    householdId: household.id,
    listId,
    memberIds: { adult: member.id },
    tokens: { adult: tokenFor(adultUserId) },
  }
}

export async function seedTwoHouseholds(db: DbContext): Promise<TwoHouseholds> {
  const a = await seedHousehold(db, 'a-adult', SEEDED_LIST_ID)
  for (const role of ['child', 'guest'] as const) {
    a.memberIds[role] = await addMember(db, a.householdId, `a-${role}`, role)
    a.tokens[role] = tokenFor(`a-${role}`)
  }
  await createInvite(db, a.householdId, {
    now: NOW,
    invite: {
      id: toInviteId(SEEDED_INVITE_ID),
      kind: 'member',
      householdId: toHouseholdId(a.householdId),
      tokenHash: hashInviteToken(SEEDED_INVITE_TOKEN),
      status: 'open',
      expiresAt: '2026-01-04T00:00:00.000Z',
      createdBy: toMemberId(a.memberIds.adult ?? ''),
      createdAt: NOW,
      claimedUsername: null,
      claimantSub: null,
      claimPending: false,
      claimedAt: null,
      usedBy: null,
    },
  })
  const b = await seedHousehold(db, 'b-adult')
  const householdAIds = [a.householdId, ...Object.values(a.memberIds)]
  return { a, b, nobodyToken: tokenFor('nobody'), householdAIds }
}
