import { createHash } from 'node:crypto'
import { canPublish, canSubscribe } from './channel-access'
import { parseAuthorizationToken, type ParsedToken } from './parse-authorization-token'
import { REALTIME_AUTH_CACHE_SECONDS } from './realtime-config'
import type {
  DeviceTokenLookup,
  Principal,
  RealtimeAuthorizerEvent,
  RealtimeAuthorizerResult,
  RealtimeLogEntry,
} from './realtime-types'

export interface RealtimeAuthorizerDeps {
  verifyMember(jwt: string): Promise<{ sub: string }>
  findHouseholdOfMember(userId: string): Promise<{ householdId: string; memberId: string } | null>
  lookupDevice: DeviceTokenLookup
  log(entry: RealtimeLogEntry): void
}

type Resolution = { principal: Principal } | { code: string }

const DENIED: RealtimeAuthorizerResult = { isAuthorized: false }

function sha256Hex(value: string): string {
  return createHash('sha256').update(value).digest('hex')
}

async function resolveMember(deps: RealtimeAuthorizerDeps, jwt: string): Promise<Resolution> {
  const { sub } = await deps.verifyMember(jwt).catch(() => ({ sub: null }))
  if (sub === null) return { code: 'INVALID_TOKEN' }
  const membership = await deps.findHouseholdOfMember(sub)
  if (membership === null) return { code: 'NO_HOUSEHOLD' }
  return {
    principal: { kind: 'member', id: membership.memberId, householdId: membership.householdId },
  }
}

async function resolveDevice(deps: RealtimeAuthorizerDeps, secret: string): Promise<Resolution> {
  const device = await deps.lookupDevice(sha256Hex(secret))
  if (device === null) return { code: 'DEVICE_UNKNOWN' }
  if (device.revokedAt !== null) return { code: 'DEVICE_REVOKED' }
  return { principal: { kind: 'device', id: device.deviceId, householdId: device.householdId } }
}

function resolvePrincipal(deps: RealtimeAuthorizerDeps, token: ParsedToken): Promise<Resolution> {
  return token.kind === 'member'
    ? resolveMember(deps, token.jwt)
    : resolveDevice(deps, token.secret)
}

function isOperationAllowed(principal: Principal, operation: string, channel: string): boolean {
  if (operation === 'EVENT_CONNECT') return true
  if (operation === 'EVENT_SUBSCRIBE') return canSubscribe(channel, principal.householdId)
  if (operation === 'EVENT_PUBLISH') return canPublish(channel, principal.householdId)
  return false
}

function authorizedResult(principal: Principal): RealtimeAuthorizerResult {
  return {
    isAuthorized: true,
    ttlOverride: REALTIME_AUTH_CACHE_SECONDS,
    handlerContext: {
      householdId: principal.householdId,
      principalKind: principal.kind,
      principalId: principal.id,
    },
  }
}

export type RealtimeAuthorizer = (
  event: RealtimeAuthorizerEvent,
) => Promise<RealtimeAuthorizerResult>

export function createRealtimeAuthorizer(deps: RealtimeAuthorizerDeps): RealtimeAuthorizer {
  return async (event) => {
    const route = event.requestContext?.operation ?? 'UNKNOWN'
    const requestId = event.requestContext?.requestId ?? 'unknown'
    const record = (
      level: RealtimeLogEntry['level'],
      householdId: string | null,
      code: string,
    ): void => {
      deps.log({ level, requestId, householdId, route, code })
    }
    const token = parseAuthorizationToken(event.authorizationToken)
    if (token === null) {
      record('warn', null, 'MALFORMED_TOKEN')
      return DENIED
    }
    const resolution = await resolvePrincipal(deps, token).catch(() => ({ code: 'LOOKUP_FAILED' }))
    if ('code' in resolution) {
      record(resolution.code === 'LOOKUP_FAILED' ? 'error' : 'warn', null, resolution.code)
      return DENIED
    }
    const { principal } = resolution
    const allowed = isOperationAllowed(principal, route, event.requestContext?.channel ?? '')
    record(
      allowed ? 'info' : 'warn',
      principal.householdId,
      allowed ? 'AUTHORIZED' : 'CHANNEL_DENIED',
    )
    return allowed ? authorizedResult(principal) : DENIED
  }
}
