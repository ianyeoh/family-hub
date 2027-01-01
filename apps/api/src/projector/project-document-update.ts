import { loadDocumentState, readDocumentAround } from '@family-hub/db'
import { CALENDAR_DOC_ID } from '@family-hub/core'
import type { StoredUpdateRecord } from './parse-stream-event'
import type { ProjectorDependencies } from './projector-dependencies'
import { publishListChange } from './publish-list-change'
import { repairDocument } from './repair-document'
import { writeProjections } from './write-projections'

export async function projectDocumentUpdate(
  record: StoredUpdateRecord,
  deps: ProjectorDependencies,
): Promise<void> {
  const { householdId, docId, seq, update } = record
  const state = await loadDocumentState(deps.db, householdId, { docId })
  const around = readDocumentAround({ docId, state, seq, update })
  await writeProjections(record, around, deps)
  await publishListChange(record, around, deps)
  if (docId === CALENDAR_DOC_ID) await repairDocument(record, around, deps)
}
