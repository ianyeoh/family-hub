import { expect, it } from 'vitest'
import { buildHousehold } from './build-household'
import { buildMember } from './build-member'
import { buildProfile } from './build-profile'

it('builds a household and applies overrides', () => {
  expect(buildHousehold().weekStartsOn).toBe(1)
  expect(buildHousehold({ name: 'Smith' }).name).toBe('Smith')
})

it('builds a member for the default household', () => {
  const member = buildMember({ role: 'child' })

  expect(member.role).toBe('child')
  expect(member.householdId).toBe(buildHousehold().id)
  expect(member.removedAt).toBeNull()
})

it('builds a profile for the default member', () => {
  const profile = buildProfile({ displayName: 'Sam' })

  expect(profile.memberId).toBe(buildMember().id)
  expect(profile.displayName).toBe('Sam')
  expect(profile.hasPin).toBe(false)
})
