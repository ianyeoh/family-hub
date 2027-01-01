import { SendMessageBatchCommand } from '@aws-sdk/client-sqs'
import type { JobMessage } from '@family-hub/core'

interface BatchClient {
  send: (command: SendMessageBatchCommand) => Promise<{ Failed?: { Code?: string }[] | undefined }>
}

export function createJobBatchSender(
  client: BatchClient,
  queueUrl: string,
): (messages: JobMessage[]) => Promise<void> {
  return async (messages) => {
    const result = await client.send(
      new SendMessageBatchCommand({
        QueueUrl: queueUrl,
        Entries: messages.map((message, index) => ({
          Id: String(index),
          MessageBody: JSON.stringify(message),
        })),
      }),
    )
    const [failed] = result.Failed ?? []
    if (failed !== undefined) throw new Error(`SQS_BATCH_FAILED ${failed.Code ?? 'unknown'}`)
  }
}
