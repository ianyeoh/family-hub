import { describe, expect, it } from 'vitest'
import { PERMISSIONS, type Permission } from './permission'
import { permissionsForRole } from './permissions-for-role'

const ADMIN_ONLY: Permission[] = [
  'household:update',
  'household:delete',
  'member:invite',
  'member:manage',
  'profile:edit:any',
  'device:pair',
  'device:revoke',
  'export:run',
]

const REPLACED = ['event:edit:own', 'event:edit:any', 'event:delete:own', 'event:delete:any']

describe('permissionsForRole', () => {
  it('defines the 21 permission names', () => {
    expect(PERMISSIONS).toHaveLength(21)
  })

  it('names event:edit, event:delete and layout:edit and none of the own and any pairs', () => {
    expect(PERMISSIONS).toEqual(
      expect.arrayContaining(['event:edit', 'event:delete', 'layout:edit']),
    )
    for (const name of REPLACED) expect(PERMISSIONS).not.toContain(name)
  })

  it('gives an admin every permission', () => {
    expect(permissionsForRole('admin')).toEqual([...PERMISSIONS])
  })

  it('gives a member every permission except the administration ones', () => {
    const expected = PERMISSIONS.filter((permission) => !ADMIN_ONLY.includes(permission))

    expect(permissionsForRole('member')).toEqual(expected)
  })

  it.each(ADMIN_ONLY)('withholds %s from a member', (permission) => {
    expect(permissionsForRole('member')).not.toContain(permission)
  })

  it('gives a member event:create, event:edit and event:delete', () => {
    expect(permissionsForRole('member')).toEqual(
      expect.arrayContaining(['event:create', 'event:edit', 'event:delete']),
    )
  })

  it('returns a copy the caller can change', () => {
    permissionsForRole('admin').pop()

    expect(permissionsForRole('admin')).toHaveLength(21)
  })

  it('gives an unknown role no permissions', () => {
    expect(Reflect.apply(permissionsForRole, undefined, ['child'])).toEqual([])
  })
})
