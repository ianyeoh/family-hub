import { householdPartition, type ItemKey } from './household-key'
import { requireDocumentId, requireEntityId } from './require-key-part'

export function entityMarkerKey(householdId: string, docId: string, entityId: string): ItemKey {
  return {
    pk: householdPartition(householdId),
    sk: `ENT#${requireDocumentId(docId)}#${requireEntityId(entityId)}`,
  }
}
