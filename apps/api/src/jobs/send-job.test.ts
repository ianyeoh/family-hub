import { SendMessageCommand, SQSClient } from '@aws-sdk/client-sqs'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createJobSender } from './send-job'

const QUEUE_URL = 'https://sqs.eu-west-1.amazonaws.com/123456789012/family-hub-dev-jobs'
const MESSAGE = {
  type: 'doc.compact',
  householdId: 'hh_01HZX3K9M2Q7R8S5T6V0W1XY2Z',
  docId: 'cal',
} as const

describe('createJobSender', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('sends the message as a JSON body to the jobs queue', async () => {
    const send = vi.spyOn(SQSClient.prototype, 'send').mockResolvedValue(undefined)

    await createJobSender({ region: 'eu-west-1', jobsQueueUrl: QUEUE_URL })(MESSAGE)

    const command = send.mock.calls[0]?.[0]
    expect(command).toBeInstanceOf(SendMessageCommand)
    expect(command).toMatchObject({
      input: { QueueUrl: QUEUE_URL, MessageBody: JSON.stringify(MESSAGE) },
    })
  })

  it('rejects when the queue send fails', async () => {
    vi.spyOn(SQSClient.prototype, 'send').mockRejectedValue(new Error('down'))

    await expect(
      createJobSender({ region: 'eu-west-1', jobsQueueUrl: QUEUE_URL })(MESSAGE),
    ).rejects.toThrow('down')
  })
})
