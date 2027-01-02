import { parseUpdateInserts } from '../projector/parse-stream-event'
import type { AuditDependencies } from './audit-dependencies'
import { auditUpdate } from './audit-update'

export async function handleAuditEvent(event: unknown, deps: AuditDependencies): Promise<void> {
  for (const insert of parseUpdateInserts(event)) {
    if ('undecodableKey' in insert) {
      deps.writeLog({
        level: 'error',
        code: 'AUDIT_RECORD_UNDECODABLE',
        key: insert.undecodableKey,
      })
      continue
    }
    await auditUpdate(insert.record, deps)
  }
}
