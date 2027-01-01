import type { SendMessageBatchCommand } from '@aws-sdk/client-sqs'
import { describe, expect, it, vi } from 'vitest'
import { createJobBatchSender } from './send-job-batch'

const HH = 'hh_01HZX3K9M2Q7R8S5T6V0W1XY2Z'
type SendFn = (command: SendMessageBatchCommand) => Promise<{ Failed?: { Code?: string }[] }>

const MESSAGES = [
  { type: 'doc.compact', householdId: HH, docId: 'cal', force: true },
  { type: 'doc.compact', householdId: HH, docId: 'lst_01HZX3K9M2Q7R8S5T6V0W1XY2Z', force: true },
] as const

describe('F79 createJobBatchSender', () => {
  it('sends one batch entry per message to the queue', async () => {
    const send = vi.fn<SendFn>().mockResolvedValue({ Failed: [] })

    await createJobBatchSender({ send }, 'https://queue')([...MESSAGES])

    const input = send.mock.calls[0]?.[0].input
    expect(input?.QueueUrl).toBe('https://queue')
    expect(input?.Entries?.map((entry) => entry.MessageBody)).toEqual(
      MESSAGES.map((message) => JSON.stringify(message)),
    )
    expect(new Set(input?.Entries?.map((entry) => entry.Id)).size).toBe(2)
  })

  it('fails when the queue rejects an entry', async () => {
    const send = vi.fn<SendFn>().mockResolvedValue({ Failed: [{ Code: 'Throttled' }] })

    await expect(createJobBatchSender({ send }, 'https://queue')([...MESSAGES])).rejects.toThrow(
      'Throttled',
    )
  })
})
