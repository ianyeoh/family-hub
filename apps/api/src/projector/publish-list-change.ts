import { isEntityId } from '@family-hub/core'
import { openItemCountChanged, type DocumentAround } from '@family-hub/db'
import type { ProjectorDependencies } from './projector-dependencies'
import type { StoredUpdateRecord } from './parse-stream-event'

export async function publishListChange(
  record: StoredUpdateRecord,
  around: DocumentAround,
  deps: ProjectorDependencies,
): Promise<void> {
  const { householdId, docId, seq, update } = record
  if (!isEntityId('lst', docId)) return
  if (!openItemCountChanged({ householdId, docId, ...around, update })) return
  await deps
    .publishEntityChanged({ householdId, entity: 'list', id: docId, change: 'updated' })
    .catch(() => {
      deps.writeLog({ level: 'warn', householdId, docId, seq, code: 'REALTIME_PUBLISH_FAILED' })
    })
}
