import { expect, it } from 'vitest'
import { buildHousehold } from './build-household'
import { buildMember } from './build-member'
import { buildCalendarEvent } from './build-calendar-event'
import { buildListItem } from './build-list-item'
import { buildProfile } from './build-profile'

it('builds a household and applies overrides', () => {
  expect(buildHousehold().weekStartsOn).toBe(1)
  expect(buildHousehold({ name: 'Smith' }).name).toBe('Smith')
})

it('builds a member for the default household', () => {
  const member = buildMember({ role: 'member' })

  expect(member.role).toBe('member')
  expect(member.householdId).toBe(buildHousehold().id)
  expect(member.removedAt).toBeNull()
})

it('builds a profile for the default member', () => {
  const profile = buildProfile({ displayName: 'Sam' })

  expect(profile.memberId).toBe(buildMember().id)
  expect(profile.displayName).toBe('Sam')
  expect(profile.hasPin).toBe(false)
})

it('builds a timed event and a list item and applies overrides', () => {
  expect(buildCalendarEvent({ title: 'Gym' }).title).toBe('Gym')
  expect(buildCalendarEvent().allDay).toBe(false)
  expect(buildListItem({ done: true }).done).toBe(true)
  expect(buildListItem().deleted).toBe(false)
})
