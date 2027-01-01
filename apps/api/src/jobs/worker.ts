import { JobMessageSchema, type JobMessage } from '@family-hub/core'

export interface SqsRecord {
  messageId: string
  body: string
}

export interface SqsBatch {
  Records: SqsRecord[]
}

export interface SqsBatchResponse {
  batchItemFailures: { itemIdentifier: string }[]
}

export interface WorkerLogEntry {
  level: 'error'
  code: 'JOB_BODY_INVALID' | 'JOB_FAILED'
  messageId: string
  householdId: string | null
  docId: string | null
  errorName: string | null
}

export interface WorkerDependencies {
  docCompact: (message: JobMessage) => Promise<void>
  writeLog: (entry: WorkerLogEntry) => void
}

function parseBody(body: string): JobMessage | null {
  try {
    const parsed = JobMessageSchema.safeParse(JSON.parse(body))
    return parsed.success ? parsed.data : null
  } catch {
    return null
  }
}

async function runJob(deps: WorkerDependencies, id: string, message: JobMessage): Promise<boolean> {
  try {
    await deps.docCompact(message)
    return true
  } catch (error) {
    deps.writeLog({
      level: 'error',
      code: 'JOB_FAILED',
      messageId: id,
      householdId: message.householdId,
      docId: message.docId,
      errorName: error instanceof Error ? error.name : null,
    })
    return false
  }
}

export function createWorkerHandler(
  deps: WorkerDependencies,
): (event: SqsBatch) => Promise<SqsBatchResponse> {
  return async (event) => {
    const failures: { itemIdentifier: string }[] = []
    for (const record of event.Records) {
      const message = parseBody(record.body)
      if (message === null) {
        deps.writeLog({
          level: 'error',
          code: 'JOB_BODY_INVALID',
          messageId: record.messageId,
          householdId: null,
          docId: null,
          errorName: null,
        })
      }
      const handled = message === null ? false : await runJob(deps, record.messageId, message)
      if (!handled) failures.push({ itemIdentifier: record.messageId })
    }
    return { batchItemFailures: failures }
  }
}
