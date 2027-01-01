import { householdPartition, type ItemKey } from './household-key'
import { paddedNumber, requireDocumentId } from './require-key-part'

export function originRangeKey(
  householdId: string,
  docId: string,
  client: number,
  clock: number,
): ItemKey {
  return {
    pk: householdPartition(householdId),
    sk: `YR#${requireDocumentId(docId)}#${paddedNumber(client, 'client')}#${paddedNumber(clock, 'clock')}`,
  }
}

export function originRangePrefix(householdId: string, docId: string): ItemKey {
  return { pk: householdPartition(householdId), sk: `YR#${requireDocumentId(docId)}#` }
}
