import type { JobMessage } from '@family-hub/core'

const BATCH_SIZE = 10

export interface DailySnapshotDependencies {
  listDocuments: () => Promise<{ householdId: string; docId: string }[]>
  sendBatch: (messages: JobMessage[]) => Promise<void>
}

export async function enqueueDailySnapshots(deps: DailySnapshotDependencies): Promise<void> {
  const messages = (await deps.listDocuments()).map(({ householdId, docId }): JobMessage => ({
    type: 'doc.compact',
    householdId,
    docId,
    force: true,
  }))
  for (let start = 0; start < messages.length; start += BATCH_SIZE) {
    await deps.sendBatch(messages.slice(start, start + BATCH_SIZE))
  }
}
