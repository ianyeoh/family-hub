import { SendMessageCommand, SQSClient } from '@aws-sdk/client-sqs'
import type { JobMessage } from '@family-hub/core'

export function createJobSender(config: {
  region: string
  jobsQueueUrl: string
}): (message: JobMessage) => Promise<void> {
  const client = new SQSClient({ region: config.region })
  return async (message) => {
    await client.send(
      new SendMessageCommand({
        QueueUrl: config.jobsQueueUrl,
        MessageBody: JSON.stringify(message),
      }),
    )
  }
}
