export const PERMISSIONS = [
  'household:read',
  'household:update',
  'household:delete',
  'member:invite',
  'member:manage',
  'profile:edit:own',
  'profile:edit:any',
  'event:read',
  'event:create',
  'event:edit:own',
  'event:edit:any',
  'event:delete:own',
  'event:delete:any',
  'list:read',
  'list:edit',
  'list:create',
  'list:delete',
  'connection:manage',
  'device:pair',
  'device:revoke',
  'reminder:manage:own',
  'export:run',
] as const

export type Permission = (typeof PERMISSIONS)[number]

export function isPermission(value: unknown): value is Permission {
  return PERMISSIONS.some((permission) => permission === value)
}
