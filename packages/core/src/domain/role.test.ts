import { expect, it } from 'vitest'
import { ROLES, isRole } from './role'

it('lists the two roles and recognises only them', () => {
  expect(ROLES).toEqual(['admin', 'member'])
  expect(isRole('admin')).toBe(true)
  expect(isRole('member')).toBe(true)
  expect(isRole('owner')).toBe(false)
  expect(isRole(3)).toBe(false)
})

it.each(['adult', 'child', 'guest'])('does not recognise the retired role %s', (value) => {
  expect(isRole(value)).toBe(false)
})
