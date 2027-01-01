import { randomBytes } from 'node:crypto'
import { PutCommand } from '@aws-sdk/lib-dynamodb'
import { createIdGenerator, toInviteId, type Invite } from '@family-hub/core'
import { buildMember, buildProfile } from '@family-hub/core/testing'
import { createInvite, householdIndexKey, type DbContext } from '../src/index'
import { seedHousehold, type SeededHousehold } from './seed-household'
import { newMemberId, newUserId } from './test-ids'

export const NOW = '2026-01-01T12:00:00.000Z'
export const LATER = '2026-01-02T12:00:00.000Z'
export const EARLIER = '2026-01-01T11:00:00.000Z'

const generator = createIdGenerator({ now: () => NOW }, Math.random)

export function newTokenHash(): string {
  return randomBytes(32).toString('hex')
}

export function buildInvite(overrides: Partial<Invite> = {}): Invite {
  return {
    id: toInviteId(generator.newId('inv')),
    kind: 'member',
    householdId: null,
    tokenHash: newTokenHash(),
    status: 'open',
    expiresAt: LATER,
    createdBy: null,
    createdAt: NOW,
    claimedUsername: null,
    claimantSub: null,
    claimPending: false,
    claimedAt: null,
    usedBy: null,
    ...overrides,
  }
}

export async function seedWithInvite(
  ctx: DbContext,
  overrides: Partial<Invite> = {},
): Promise<{ seeded: SeededHousehold; invite: Invite }> {
  const seeded = await seedHousehold(ctx)
  const invite = buildInvite({
    householdId: seeded.household.id,
    createdBy: seeded.member.id,
    ...overrides,
  })
  await createInvite(ctx, seeded.household.id, { invite, now: NOW })
  return { seeded, invite }
}

export async function putHouseholdMarker(ctx: DbContext, householdId: string): Promise<void> {
  await ctx.client.send(
    new PutCommand({
      TableName: ctx.tableName,
      Item: { ...householdIndexKey(householdId), entity: 'household-index', hhId: householdId },
    }),
  )
}

export function newAcceptor(householdId: Invite['householdId']): {
  sub: string
  member: ReturnType<typeof buildMember>
  profile: ReturnType<typeof buildProfile>
} {
  const sub = newUserId()
  const member = buildMember({
    id: newMemberId(),
    householdId: householdId ?? undefined,
    userId: sub,
    createdAt: NOW,
  })
  return { sub, member, profile: buildProfile({ memberId: member.id, displayName: 'Sam' }) }
}
