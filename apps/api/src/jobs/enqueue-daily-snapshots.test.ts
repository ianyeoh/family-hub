import { describe, expect, it, vi } from 'vitest'
import { enqueueDailySnapshots } from './enqueue-daily-snapshots'

const HH = 'hh_01HZX3K9M2Q7R8S5T6V0W1XY2Z'

function targets(count: number): { householdId: string; docId: string }[] {
  return Array.from({ length: count }, () => ({ householdId: HH, docId: 'cal' }))
}

describe('F79 enqueueDailySnapshots', () => {
  it('sends the documents in batches of 10', async () => {
    const sendBatch = vi.fn().mockResolvedValue(undefined)

    await enqueueDailySnapshots({ listDocuments: () => Promise.resolve(targets(25)), sendBatch })

    expect(sendBatch.mock.calls.map((call: unknown[][]) => call[0]?.length)).toEqual([10, 10, 5])
  })

  it('sends a forced doc.compact message for each document', async () => {
    const sendBatch = vi.fn().mockResolvedValue(undefined)

    await enqueueDailySnapshots({
      listDocuments: () =>
        Promise.resolve([{ householdId: HH, docId: 'lst_01HZX3K9M2Q7R8S5T6V0W1XY2Z' }]),
      sendBatch,
    })

    expect(sendBatch).toHaveBeenCalledExactlyOnceWith([
      {
        type: 'doc.compact',
        householdId: HH,
        docId: 'lst_01HZX3K9M2Q7R8S5T6V0W1XY2Z',
        force: true,
      },
    ])
  })

  it('sends nothing when there are no documents', async () => {
    const sendBatch = vi.fn()

    await enqueueDailySnapshots({ listDocuments: () => Promise.resolve([]), sendBatch })

    expect(sendBatch).not.toHaveBeenCalled()
  })

  it('fails when a batch fails', async () => {
    const sendBatch = vi.fn().mockRejectedValue(new Error('sqs down'))

    await expect(
      enqueueDailySnapshots({ listDocuments: () => Promise.resolve(targets(1)), sendBatch }),
    ).rejects.toThrow('sqs down')
  })
})
