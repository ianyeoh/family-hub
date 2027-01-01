import type { Role } from '../domain/role'
import { PERMISSIONS, type Permission } from './permission'

const READ_ONLY: readonly Permission[] = ['household:read', 'event:read', 'list:read']

const CHILD: readonly Permission[] = [
  ...READ_ONLY,
  'profile:edit:own',
  'event:create',
  'event:edit:own',
  'event:delete:own',
  'list:edit',
]

const BY_ROLE: Record<Role, readonly Permission[]> = {
  adult: PERMISSIONS,
  child: CHILD,
  guest: READ_ONLY,
}

export function permissionsForRole(role: Role): Permission[] {
  return [...BY_ROLE[role]]
}
