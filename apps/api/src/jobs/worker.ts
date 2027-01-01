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

export interface WorkerDependencies {
  docCompact: (message: JobMessage) => Promise<void>
}

function parseBody(body: string): JobMessage | null {
  try {
    const parsed = JobMessageSchema.safeParse(JSON.parse(body))
    return parsed.success ? parsed.data : null
  } catch {
    return null
  }
}

function run(deps: WorkerDependencies, message: JobMessage): Promise<void> {
  return deps.docCompact(message)
}

export function createWorkerHandler(
  deps: WorkerDependencies,
): (event: SqsBatch) => Promise<SqsBatchResponse> {
  return async (event) => {
    const failures: { itemIdentifier: string }[] = []
    for (const record of event.Records) {
      const message = parseBody(record.body)
      const handled =
        message === null
          ? false
          : await run(deps, message).then(
              () => true,
              () => false,
            )
      if (!handled) failures.push({ itemIdentifier: record.messageId })
    }
    return { batchItemFailures: failures }
  }
}
