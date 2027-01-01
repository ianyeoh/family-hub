import { householdPartition, type ItemKey } from './household-key'
import { paddedNumber, requireDocumentId } from './require-key-part'

export function updateKey(householdId: string, docId: string, seq: number): ItemKey {
  return {
    pk: householdPartition(householdId),
    sk: `UPD#${requireDocumentId(docId)}#${paddedNumber(seq, 'seq')}`,
  }
}
