import { describe, expect, it } from 'vitest'
import { buildHousehold, buildMember, buildProfile } from '@family-hub/core/testing'
import { mapHousehold } from './household-mapper'
import { mapMember } from './member-mapper'
import { mapProfile } from './profile-mapper'
import { toHouseholdItem, toMemberItem, toProfileItem } from './item-builders'

describe('household mapper', () => {
  it('round-trips a household', () => {
    const household = buildHousehold({ purgeAt: '2026-02-01T00:00:00.000Z' })

    expect(mapHousehold(toHouseholdItem(household))).toEqual(household)
  })

  it('throws when a required field is missing', () => {
    expect(() => mapHousehold({ entity: 'household' })).toThrow(Error)
  })

  it('throws when the week start is not 0 or 1', () => {
    const item = { ...toHouseholdItem(buildHousehold()), weekStartsOn: 3 }

    expect(() => mapHousehold(item)).toThrow(Error)
  })
})

describe('member mapper', () => {
  it('round-trips a member', () => {
    const member = buildMember()

    expect(mapMember(toMemberItem(member))).toEqual(member)
  })

  it('round-trips a member without a login', () => {
    const member = buildMember({ userId: null, removedAt: '2026-03-01T00:00:00.000Z' })

    expect(mapMember(toMemberItem(member))).toEqual(member)
  })

  it.each(['owner', 'guest', ''])('refuses the unknown role %j with FORBIDDEN', (role) => {
    const item = { ...toMemberItem(buildMember()), role }

    expect(() => mapMember(item)).toThrow(expect.objectContaining({ code: 'FORBIDDEN' }))
  })

  it('names the member and never the role value in the refusal', () => {
    const member = buildMember()
    const item = { ...toMemberItem(member), role: 'owner' }

    expect(() => mapMember(item)).toThrow(expect.objectContaining({ memberId: member.id }))
    expect(() => mapMember(item)).not.toThrow(/owner/)
  })

  it.each(['adult', 'child'])('refuses the retired stored role %s with FORBIDDEN', (stored) => {
    const member = buildMember()
    const item = { ...toMemberItem(member), role: stored }

    expect(() => mapMember(item)).toThrow(
      expect.objectContaining({ code: 'FORBIDDEN', memberId: member.id }),
    )
  })

  it.each([
    ['admin', 'admin'],
    ['member', 'member'],
  ])('reads the stored role %s as %s', (stored, role) => {
    const item = { ...toMemberItem(buildMember()), role: stored }

    expect(mapMember(item).role).toBe(role)
  })

  it('throws when an id has the wrong prefix', () => {
    const item = { ...toMemberItem(buildMember()), memberId: 'hh_x' }

    expect(() => mapMember(item)).toThrow(Error)
  })

  it('throws when the login id is neither text nor null', () => {
    const item = { ...toMemberItem(buildMember()), userId: 5 }

    expect(() => mapMember(item)).toThrow(Error)
  })
})

describe('profile mapper', () => {
  it('round-trips a profile', () => {
    const profile = buildProfile({ avatarKey: 'avatars/a.png' })

    expect(
      mapProfile(toProfileItem(buildMember().householdId, profile, '2026-01-01T00:00:00.000Z')),
    ).toEqual(profile)
  })

  it('reports a pin without exposing the hash', () => {
    const item = {
      ...toProfileItem(buildMember().householdId, buildProfile(), '2026-01-01T00:00:00.000Z'),
      pinHash: 'secret-hash',
    }

    const profile = mapProfile(item)

    expect(profile.hasPin).toBe(true)
    expect(JSON.stringify(profile)).not.toContain('secret-hash')
  })

  it('keeps a colour outside the palette so the member still reads', () => {
    const item = {
      ...toProfileItem(buildMember().householdId, buildProfile(), '2026-01-01T00:00:00.000Z'),
      colour: '#000000',
    }

    expect(mapProfile(item).colour).toBe('#000000')
  })

  it('still throws when the colour is not text', () => {
    const item = {
      ...toProfileItem(buildMember().householdId, buildProfile(), '2026-01-01T00:00:00.000Z'),
      colour: 5,
    }

    expect(() => mapProfile(item)).toThrow(Error)
  })
})
