import { createHash } from 'node:crypto'
import {
  createRealtimeAuthorizer,
  type RealtimeAuthorizer,
  type RealtimeAuthorizerDeps,
} from './create-realtime-authorizer'
import type { DeviceRecord, RealtimeAuthorizerEvent, RealtimeLogEntry } from './realtime-types'

export const HOUSEHOLD_A = 'hh_01HZX3K8Q2V4N6P8R0T2W4Y6A0'
export const HOUSEHOLD_B = 'hh_01HZX3K8Q2V4N6P8R0T2W4Y6B1'

export const channelSegmentOf = (householdId: string): string => householdId.replace('_', '-')

export const sha256Hex = (value: string): string => createHash('sha256').update(value).digest('hex')

export interface FakeWorld {
  members: Map<string, { householdId: string; memberId: string }>
  devices: Map<string, DeviceRecord>
  orphans: Set<string>
  logs: RealtimeLogEntry[]
}

export function makeWorld(): FakeWorld {
  return { members: new Map(), devices: new Map(), orphans: new Set(), logs: [] }
}

export function addMember(world: FakeWorld, jwt: string, householdId: string): void {
  world.members.set(jwt, { householdId, memberId: `mem_${jwt}` })
}

export function addDevice(world: FakeWorld, secret: string, record: DeviceRecord): void {
  world.devices.set(sha256Hex(secret), record)
}

export function depsOf(world: FakeWorld): RealtimeAuthorizerDeps {
  return {
    verifyMember: (jwt) =>
      world.members.has(jwt) || world.orphans.has(jwt)
        ? Promise.resolve({ sub: jwt })
        : Promise.reject(new Error('invalid')),
    findHouseholdOfMember: (userId) => Promise.resolve(world.members.get(userId) ?? null),
    lookupDevice: (hash) => Promise.resolve(world.devices.get(hash) ?? null),
    log: (entry): void => {
      world.logs.push(entry)
    },
  }
}

export function authorizerFor(world: FakeWorld): RealtimeAuthorizer {
  return createRealtimeAuthorizer(depsOf(world))
}

export function eventOf(
  authorizationToken: string | undefined,
  operation: string,
  channel?: string,
): RealtimeAuthorizerEvent {
  const requestContext = { requestId: 'req-1', operation, ...(channel ? { channel } : {}) }
  return authorizationToken === undefined
    ? { requestContext }
    : { authorizationToken, requestContext }
}
