import { isEntityId } from '../ids/entity-id'
import type { IdPrefix } from '../ids/id-prefix'
import { InvalidEntityIdError } from '../ids/invalid-entity-id-error'

export type HouseholdId = string & { readonly __brand: 'HouseholdId' }
export type MemberId = string & { readonly __brand: 'MemberId' }
export type InviteId = string & { readonly __brand: 'InviteId' }

export function isHouseholdId(value: string): value is HouseholdId {
  return isEntityId('hh', value)
}

export function isMemberId(value: string): value is MemberId {
  return isEntityId('mem', value)
}

export function isInviteId(value: string): value is InviteId {
  return isEntityId('inv', value)
}

function fail(prefix: IdPrefix, value: string): never {
  throw new InvalidEntityIdError(prefix, value)
}

export function toHouseholdId(value: string): HouseholdId {
  return isHouseholdId(value) ? value : fail('hh', value)
}

export function toMemberId(value: string): MemberId {
  return isMemberId(value) ? value : fail('mem', value)
}

export function toInviteId(value: string): InviteId {
  return isInviteId(value) ? value : fail('inv', value)
}
