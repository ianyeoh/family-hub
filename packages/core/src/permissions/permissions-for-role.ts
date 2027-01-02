import type { Role } from '../domain/role'
import { PERMISSIONS, type Permission } from './permission'

const ADMIN_ONLY: readonly Permission[] = [
  'household:update',
  'household:delete',
  'member:invite',
  'member:manage',
  'profile:edit:any',
  'device:pair',
  'device:revoke',
  'export:run',
]

const BY_ROLE: Record<Role, readonly Permission[]> = {
  admin: PERMISSIONS,
  member: PERMISSIONS.filter((permission) => !ADMIN_ONLY.includes(permission)),
}

export function permissionsForRole(role: Role): Permission[] {
  return Object.hasOwn(BY_ROLE, role) ? [...BY_ROLE[role]] : []
}
