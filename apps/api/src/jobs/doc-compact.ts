import { JobMessageSchema } from '@family-hub/core'
import type { CompactResult } from '@family-hub/db'

export interface DocCompactedMessage {
  householdId: string
  docId: string
  snapshotSeq: number
}

export interface DocCompactDependencies {
  compact: (target: { householdId: string; docId: string }) => Promise<CompactResult>
  publishDocCompacted: (message: DocCompactedMessage) => Promise<void>
}

export async function handleDocCompactJob(
  message: unknown,
  deps: DocCompactDependencies,
): Promise<void> {
  const job = JobMessageSchema.parse(message)
  const result = await deps.compact({ householdId: job.householdId, docId: job.docId })
  if (!result.compacted) return
  await deps.publishDocCompacted({
    householdId: job.householdId,
    docId: job.docId,
    snapshotSeq: result.snapshotSeq,
  })
}
