import { describe, expect, it } from 'vitest'
import { getMember, removeMember, setMemberRole } from '../src/index'
import { createTestTable } from './create-test-table'
import { seedHousehold } from './seed-household'
import { seedMember } from './seed-member'
import { newMemberId } from './test-ids'

const ctx = await createTestTable()
const AT = '2026-03-01T00:00:00.000Z'

async function roleOf(householdId: string, memberId: string): Promise<string | undefined> {
  return (await getMember(ctx, householdId, memberId))?.role
}

describe('setMemberRole', () => {
  it('promotes a member with a sign-in to admin', async () => {
    const { household } = await seedHousehold(ctx)
    const other = await seedMember(ctx, household, { role: 'member' })

    await setMemberRole(ctx, household.id, { memberId: other.id, role: 'admin', at: AT })

    expect(await roleOf(household.id, other.id)).toBe('admin')
  })

  it('refuses to promote a profile with no sign-in', async () => {
    const { household } = await seedHousehold(ctx)
    const profileOnly = await seedMember(ctx, household, { role: 'member', userId: null })

    await expect(
      setMemberRole(ctx, household.id, { memberId: profileOnly.id, role: 'admin', at: AT }),
    ).rejects.toMatchObject({
      code: 'VALIDATION_FAILED',
      details: [{ path: 'memberId', issue: 'login_required' }],
    })
    expect(await roleOf(household.id, profileOnly.id)).toBe('member')
  })

  it('demotes an admin while another admin remains', async () => {
    const { household, member } = await seedHousehold(ctx)
    await seedMember(ctx, household, { role: 'admin' })

    await setMemberRole(ctx, household.id, { memberId: member.id, role: 'member', at: AT })

    expect(await roleOf(household.id, member.id)).toBe('member')
  })

  it('answers LAST_ADMIN when the only admin is demoted', async () => {
    const { household, member } = await seedHousehold(ctx)
    await seedMember(ctx, household, { role: 'member' })

    await expect(
      setMemberRole(ctx, household.id, { memberId: member.id, role: 'member', at: AT }),
    ).rejects.toMatchObject({ code: 'LAST_ADMIN' })
    expect(await roleOf(household.id, member.id)).toBe('admin')
  })

  it('answers NOT_FOUND for a member of another household', async () => {
    const mine = await seedHousehold(ctx)
    const theirs = await seedHousehold(ctx)

    await expect(
      setMemberRole(ctx, mine.household.id, { memberId: theirs.member.id, role: 'member', at: AT }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' })
    await expect(
      setMemberRole(ctx, mine.household.id, { memberId: newMemberId(), role: 'member', at: AT }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' })
  })

  it('leaves one admin when two admins are demoted at the same time', async () => {
    for (let round = 0; round < 8; round += 1) {
      const { household, member } = await seedHousehold(ctx)
      const second = await seedMember(ctx, household, { role: 'admin' })

      const results = await Promise.allSettled([
        setMemberRole(ctx, household.id, { memberId: member.id, role: 'member', at: AT }),
        setMemberRole(ctx, household.id, { memberId: second.id, role: 'member', at: AT }),
      ])

      const roles = [await roleOf(household.id, member.id), await roleOf(household.id, second.id)]
      expect(roles.filter((role) => role === 'admin')).toHaveLength(1)
      expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1)
      const refused = results.find((result) => result.status === 'rejected')
      expect(refused?.reason).toMatchObject({ code: 'LAST_ADMIN' })
    }
  })
})

describe('removeMember', () => {
  it('removes a member and keeps the household admin', async () => {
    const { household, member } = await seedHousehold(ctx)
    const other = await seedMember(ctx, household, { role: 'member' })

    await removeMember(ctx, household.id, { memberId: other.id, at: AT })

    expect((await getMember(ctx, household.id, other.id))?.removedAt).toBe(AT)
    expect((await getMember(ctx, household.id, member.id))?.removedAt).toBeNull()
  })

  it('answers LAST_ADMIN when the only admin is removed', async () => {
    const { household, member } = await seedHousehold(ctx)

    await expect(
      removeMember(ctx, household.id, { memberId: member.id, at: AT }),
    ).rejects.toMatchObject({ code: 'LAST_ADMIN' })
  })

  it('answers LAST_ADMIN when another admin removes the last remaining admin', async () => {
    const { household, member } = await seedHousehold(ctx)
    const second = await seedMember(ctx, household, { role: 'admin' })
    await removeMember(ctx, household.id, { memberId: second.id, at: AT })

    await expect(
      removeMember(ctx, household.id, { memberId: member.id, at: AT }),
    ).rejects.toMatchObject({ code: 'LAST_ADMIN' })
  })

  it('leaves one admin when two admins are removed at the same time', async () => {
    const { household, member } = await seedHousehold(ctx)
    const second = await seedMember(ctx, household, { role: 'admin' })

    const results = await Promise.allSettled([
      removeMember(ctx, household.id, { memberId: member.id, at: AT }),
      removeMember(ctx, household.id, { memberId: second.id, at: AT }),
    ])

    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1)
  })
})
