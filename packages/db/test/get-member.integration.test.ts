import { describe, expect, it } from 'vitest'
import { getHousehold, getMember } from '../src/index'
import { createTestTable } from './create-test-table'
import { seedHousehold } from './seed-household'
import { newHouseholdId, newMemberId } from './test-ids'

const ctx = await createTestTable()

describe('getMember', () => {
  it('returns the member of its own household', async () => {
    const { household, member } = await seedHousehold(ctx)

    expect(await getMember(ctx, household.id, member.id)).toEqual(member)
  })

  it('returns null for a member of another household', async () => {
    const mine = await seedHousehold(ctx)
    const theirs = await seedHousehold(ctx)

    expect(await getMember(ctx, mine.household.id, theirs.member.id)).toBeNull()
  })

  it('returns null for an unknown member', async () => {
    const { household } = await seedHousehold(ctx)

    expect(await getMember(ctx, household.id, newMemberId())).toBeNull()
  })
})

describe('getHousehold', () => {
  it('returns the stored household', async () => {
    const { household } = await seedHousehold(ctx)

    expect(await getHousehold(ctx, household.id)).toEqual(household)
  })

  it('returns null for an unknown household', async () => {
    expect(await getHousehold(ctx, newHouseholdId())).toBeNull()
  })
})
