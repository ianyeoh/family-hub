import { isEntityId } from '../ids/entity-id'
import type { IdPrefix } from '../ids/id-prefix'
import { InvalidEntityIdError } from '../ids/invalid-entity-id-error'

export type EventId = string & { readonly __brand: 'EventId' }
export type ListItemId = string & { readonly __brand: 'ListItemId' }

export function isEventId(value: string): value is EventId {
  return isEntityId('evt', value)
}

export function isListItemId(value: string): value is ListItemId {
  return isEntityId('itm', value)
}

function fail(prefix: IdPrefix, value: string): never {
  throw new InvalidEntityIdError(prefix, value)
}

export function toEventId(value: string): EventId {
  return isEventId(value) ? value : fail('evt', value)
}

export function toListItemId(value: string): ListItemId {
  return isListItemId(value) ? value : fail('itm', value)
}
