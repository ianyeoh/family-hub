import {
  checkDocumentChange,
  checkDocumentInvariants,
  createSharedDocument,
  planInvariantRepairs,
  type DocumentChange,
  type SharedDocument,
} from '@family-hub/core'
import {
  appendDocumentUpdate,
  loadDocumentState,
  lookupOriginRanges,
  readDocumentThrough,
  type DocumentAround,
} from '@family-hub/db'
import type { ProjectorDependencies } from './projector-dependencies'
import type { StoredUpdateRecord } from './parse-stream-event'

export const REPAIR_CLIENT_ID = 'cli_worker'
const REPAIR_PERMISSIONS = ['event:edit:any'] as const

async function currentDocument(
  record: StoredUpdateRecord,
  deps: ProjectorDependencies,
): Promise<SharedDocument> {
  const { householdId, docId } = record
  const state = await loadDocumentState(deps.db, householdId, { docId })
  return readDocumentThrough({ docId, state, throughSeq: Number.MAX_SAFE_INTEGER })
}

async function appendRepair(
  record: StoredUpdateRecord,
  deps: ProjectorDependencies,
  update: Uint8Array,
): Promise<void> {
  const { householdId, docId, seq } = record
  const checked = await checkDocumentChange({
    principal: { permissions: [...REPAIR_PERMISSIONS], memberId: null, kind: 'device' },
    update,
    lookupOrigins: (ids) => lookupOriginRanges(deps.db, householdId, { docId }, ids),
    lookupExisting: (ids) => Promise.resolve(ids.map(() => false)),
  })
  if (!checked.ok) {
    deps.writeLog({ level: 'error', householdId, docId, seq, code: checked.reason })
    return
  }
  const at = deps.clock.now()
  const repairSeq = await appendDocumentUpdate(deps.db, householdId, {
    docId,
    update,
    by: null,
    clientId: REPAIR_CLIENT_ID,
    at,
    newRanges: checked.newRanges,
  })
  await deps
    .publishDocUpdate({
      householdId,
      docId,
      seq: repairSeq,
      update: Buffer.from(update).toString('base64'),
      byMemberId: null,
      clientId: REPAIR_CLIENT_ID,
    })
    .catch(() => {
      deps.writeLog({ level: 'warn', householdId, docId, seq, code: 'REALTIME_PUBLISH_FAILED' })
    })
}

function writeRepairs(
  current: SharedDocument,
  changes: DocumentChange[],
  deps: ProjectorDependencies,
): Uint8Array[] {
  const writer = createSharedDocument({
    docId: current.docId,
    clock: deps.clock,
    actor: { memberId: null, clientId: REPAIR_CLIENT_ID },
    state: current.encodeState(),
  })
  return changes.map((change) => writer.applyLocalChange(change))
}

export async function repairDocument(
  record: StoredUpdateRecord,
  around: DocumentAround,
  deps: ProjectorDependencies,
): Promise<void> {
  const checked = checkDocumentInvariants({ after: around.after })
  if (checked.ok) return
  const { householdId, docId, seq } = record
  for (const violation of checked.violations) {
    deps.writeLog({
      level: 'warn',
      householdId,
      docId,
      seq,
      code: violation.code,
      eventId: violation.eventId,
    })
  }
  const current = await currentDocument(record, deps)
  const changes = planInvariantRepairs({ before: around.before, after: current })
  for (const update of writeRepairs(current, changes, deps)) {
    await appendRepair(record, deps, update)
  }
}
