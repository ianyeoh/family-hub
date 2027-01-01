import { householdIdFromPartition, householdPartition, type ItemKey } from './household-key'
import { requireDocumentId } from './require-key-part'

export const DOCUMENT_SORT_PREFIX = 'DOC#'

export function documentKey(householdId: string, docId: string): ItemKey {
  return {
    pk: householdPartition(householdId),
    sk: `${DOCUMENT_SORT_PREFIX}${requireDocumentId(docId)}`,
  }
}

export function documentTargetOf(key: ItemKey): { householdId: string; docId: string } {
  return {
    householdId: householdIdFromPartition(key.pk),
    docId: requireDocumentId(key.sk.slice(DOCUMENT_SORT_PREFIX.length)),
  }
}
