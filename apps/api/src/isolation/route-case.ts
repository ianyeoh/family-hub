import type { ErrorCode, Permission } from '@family-hub/core'

export interface RouteCase {
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  path: string
  access: 'public' | 'user' | { permission: Permission }
  body?: unknown
  foreignPath?: string
  foreignCode?: ErrorCode
}
