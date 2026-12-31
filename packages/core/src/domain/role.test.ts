import { expect, it } from 'vitest'
import { ROLES, isRole } from './role'

it('lists the three roles and recognises only them', () => {
  expect(ROLES).toEqual(['adult', 'child', 'guest'])
  expect(isRole('adult')).toBe(true)
  expect(isRole('owner')).toBe(false)
  expect(isRole(3)).toBe(false)
})
