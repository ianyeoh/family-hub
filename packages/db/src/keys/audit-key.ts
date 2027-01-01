import { householdPartition, type ItemKey } from './household-key'
import { paddedNumber, requireAuditAt, requireDocumentId } from './require-key-part'

export function auditKey(
  householdId: string,
  at: string,
  docId: string,
  seq: number,
  n: number,
): ItemKey {
  return {
    pk: householdPartition(householdId),
    sk: `AUDIT#${requireAuditAt(at)}#${requireDocumentId(docId)}#${paddedNumber(seq, 'seq')}#${paddedNumber(n, 'n')}`,
  }
}
