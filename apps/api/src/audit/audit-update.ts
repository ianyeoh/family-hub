import { describeDocumentChanges } from '@family-hub/core'
import { loadDocumentState, readDocumentThrough } from '@family-hub/db'
import type { StoredUpdateRecord } from '../projector/parse-stream-event'
import type { AuditDependencies } from './audit-dependencies'
import { writeAuditItems } from './write-audit-items'

function isInstant(value: string): boolean {
  const time = Date.parse(value)
  return !Number.isNaN(time) && new Date(time).toISOString() === value
}

export async function auditUpdate(
  record: StoredUpdateRecord,
  deps: AuditDependencies,
): Promise<void> {
  const { householdId, docId, seq, update, at } = record
  if (!isInstant(at)) {
    deps.writeLog({ level: 'error', code: 'AUDIT_RECORD_BAD_AT', householdId, docId, seq })
    return
  }
  const state = await loadDocumentState(deps.db, householdId, { docId, upToSeq: seq - 1 })
  if (state.snapshotSeq >= seq) {
    deps.writeLog({ level: 'warn', code: 'AUDIT_SNAPSHOT_COVERS_UPDATE', householdId, docId, seq })
    return
  }
  const before = readDocumentThrough({ docId, state, throughSeq: seq - 1 })
  await writeAuditItems(record, describeDocumentChanges({ before, update }), deps)
}
