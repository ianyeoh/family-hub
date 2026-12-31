export type RealtimeOperation = 'EVENT_CONNECT' | 'EVENT_SUBSCRIBE' | 'EVENT_PUBLISH'

export type PrincipalKind = 'member' | 'device'

export interface Principal {
  kind: PrincipalKind
  id: string
  householdId: string
}

export interface RealtimeAuthorizerEvent {
  authorizationToken?: string
  requestContext?: { requestId?: string; operation?: string; channel?: string }
}

export interface RealtimeHandlerContext {
  householdId: string
  principalKind: PrincipalKind
  principalId: string
}

export interface RealtimeAuthorizerResult {
  isAuthorized: boolean
  handlerContext?: RealtimeHandlerContext
  ttlOverride?: number
}

export interface DeviceRecord {
  deviceId: string
  householdId: string
  revokedAt: string | null
}

export type DeviceTokenLookup = (tokenHash: string) => Promise<DeviceRecord | null>

export interface RealtimeLogEntry {
  level: 'info' | 'warn' | 'error'
  requestId: string
  householdId: string | null
  route: string
  code: string
}
