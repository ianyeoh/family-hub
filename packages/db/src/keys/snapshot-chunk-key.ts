import { AppError } from '@family-hub/core'
import { householdPartition, type ItemKey } from './household-key'
import { paddedNumber, requireDocumentId } from './require-key-part'

const MAX_CHUNK = 999
const CHUNK_WIDTH = 3

export interface SnapshotChunkAddress {
  householdId: string
  docId: string
  snapshotSeq: number
  chunk: number
}

function paddedChunk(chunk: number): string {
  if (!Number.isInteger(chunk) || chunk < 0 || chunk > MAX_CHUNK) {
    throw new AppError('VALIDATION_FAILED', [{ path: 'chunk', issue: 'invalid_key_part' }])
  }
  return String(chunk).padStart(CHUNK_WIDTH, '0')
}

export function snapshotChunkKey(address: SnapshotChunkAddress): ItemKey {
  const { householdId, docId, snapshotSeq, chunk } = address
  return {
    pk: householdPartition(householdId),
    sk: `SNAP#${requireDocumentId(docId)}#${paddedNumber(snapshotSeq, 'snapshotSeq')}#${paddedChunk(chunk)}`,
  }
}

export function snapshotDocumentPrefix(householdId: string, docId: string): ItemKey {
  return {
    pk: householdPartition(householdId),
    sk: `SNAP#${requireDocumentId(docId)}#`,
  }
}
