import { InvalidEntityIdError, isEntityId } from '@family-hub/core'
import { householdPartition, type ItemKey } from './household-key'

export function listKey(householdId: string, listId: string): ItemKey {
  if (!isEntityId('lst', listId)) throw new InvalidEntityIdError('lst', listId)
  return { pk: householdPartition(householdId), sk: `LIST#${listId}` }
}
