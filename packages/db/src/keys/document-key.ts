import { householdPartition, type ItemKey } from './household-key'
import { requireDocumentId } from './require-key-part'

export function documentKey(householdId: string, docId: string): ItemKey {
  return { pk: householdPartition(householdId), sk: `DOC#${requireDocumentId(docId)}` }
}
