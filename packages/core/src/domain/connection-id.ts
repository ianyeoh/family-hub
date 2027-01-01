import { isEntityId } from '../ids/entity-id'
import { InvalidEntityIdError } from '../ids/invalid-entity-id-error'

export type ConnectionId = string & { readonly __brand: 'ConnectionId' }

export function isConnectionId(value: string): value is ConnectionId {
  return isEntityId('con', value)
}

export function toConnectionId(value: string): ConnectionId {
  if (!isConnectionId(value)) {
    throw new InvalidEntityIdError('con', value)
  }
  return value
}
