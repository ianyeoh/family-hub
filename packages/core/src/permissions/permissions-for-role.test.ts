import { describe, expect, it } from 'vitest'
import { PERMISSIONS, type Permission } from './permission'
import { permissionsForRole } from './permissions-for-role'

const ADULT_ONLY: Permission[] = [
  'household:update',
  'household:delete',
  'member:invite',
  'member:manage',
  'profile:edit:any',
  'event:edit:any',
  'event:delete:any',
  'list:create',
  'list:delete',
  'connection:manage',
  'device:pair',
  'device:revoke',
  'reminder:manage:own',
  'export:run',
]

describe('permissionsForRole', () => {
  it('defines the 22 permission names', () => {
    expect(PERMISSIONS).toHaveLength(22)
  })

  it('gives an adult every household permission', () => {
    expect(permissionsForRole('adult')).toEqual([...PERMISSIONS])
  })

  it('gives a child event:create but not member:invite', () => {
    const child = permissionsForRole('child')

    expect(child).toContain('event:create')
    expect(child).not.toContain('member:invite')
    for (const permission of ADULT_ONLY) expect(child).not.toContain(permission)
  })

  it('gives a child the own-item and list edit permissions of the table', () => {
    expect(permissionsForRole('child')).toEqual([
      'household:read',
      'event:read',
      'list:read',
      'profile:edit:own',
      'event:create',
      'event:edit:own',
      'event:delete:own',
      'list:edit',
    ])
  })

  it('gives a guest read permissions only', () => {
    expect(permissionsForRole('guest')).toEqual(['household:read', 'event:read', 'list:read'])
  })

  it('returns a copy the caller can change', () => {
    permissionsForRole('adult').pop()

    expect(permissionsForRole('adult')).toHaveLength(22)
  })
})
