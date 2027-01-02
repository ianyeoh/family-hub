import type { ErrorCode, Permission } from '@family-hub/core'

type JsonBody = Record<string, unknown>
type RouteBody = JsonBody | (() => JsonBody)

export interface RouteCase {
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  path: string
  access: 'public' | 'user' | { permission: Permission }
  body?: RouteBody
  foreignPath?: string
  foreignCode?: ErrorCode
}
