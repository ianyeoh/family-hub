import {
  createIdGenerator,
  toConnectionId,
  toHouseholdId,
  toMemberId,
  type ConnectionId,
  type HouseholdId,
  type MemberId,
} from '@family-hub/core'

const generator = createIdGenerator({ now: () => new Date().toISOString() }, Math.random)

export function newHouseholdId(): HouseholdId {
  return toHouseholdId(generator.newId('hh'))
}

export function newMemberId(): MemberId {
  return toMemberId(generator.newId('mem'))
}

export function newUserId(): string {
  return `user-${generator.newId('cli')}`
}

export function newListId(): string {
  return generator.newId('lst')
}

export function newConnectionId(): ConnectionId {
  return toConnectionId(generator.newId('con'))
}
