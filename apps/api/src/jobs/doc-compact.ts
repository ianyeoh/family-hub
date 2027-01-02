import { JobMessageSchema, type Clock } from '@family-hub/core'
import type { CompactResult, DailySnapshotTarget } from '@family-hub/db'

export interface DocCompactedMessage {
  householdId: string
  docId: string
  snapshotSeq: number
}

export interface DocCompactDependencies {
  compact: (target: {
    householdId: string
    docId: string
    force?: boolean
  }) => Promise<CompactResult>
  publishDocCompacted: (message: DocCompactedMessage) => Promise<void>
  copyDailySnapshot: (target: DailySnapshotTarget) => Promise<void>
  clock: Clock
}

const UTC_DATE_LENGTH = 10

export async function handleDocCompactJob(
  message: unknown,
  deps: DocCompactDependencies,
): Promise<void> {
  const job = JobMessageSchema.parse(message)
  const { householdId, docId } = job
  const force = job.force === true
  const result = await deps.compact(force ? { householdId, docId, force } : { householdId, docId })
  if (result.compacted) {
    await deps.publishDocCompacted({ householdId, docId, snapshotSeq: result.snapshotSeq })
  }
  if (force) {
    const date = deps.clock.now().slice(0, UTC_DATE_LENGTH)
    await deps.copyDailySnapshot({ householdId, docId, date })
  }
}
