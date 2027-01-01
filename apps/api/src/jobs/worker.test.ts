import { describe, expect, it, vi } from 'vitest'
import { createWorkerHandler, type WorkerLogEntry } from './worker'

const HH = 'hh_01HZX3K9M2Q7R8S5T6V0W1XY2Z'
const VALID = JSON.stringify({ type: 'doc.compact', householdId: HH, docId: 'cal' })

function record(messageId: string, body: string): { messageId: string; body: string } {
  return { messageId, body }
}

describe('worker handler', () => {
  it('a record with an unknown type is returned in batchItemFailures', async () => {
    const docCompact = vi.fn().mockResolvedValue(undefined)
    const handler = createWorkerHandler({ docCompact, writeLog: vi.fn() })

    const result = await handler({
      Records: [record('m1', JSON.stringify({ type: 'unknown' }))],
    })

    expect(result).toEqual({ batchItemFailures: [{ itemIdentifier: 'm1' }] })
    expect(docCompact).not.toHaveBeenCalled()
  })

  it('returns a record with a body that is not JSON', async () => {
    const handler = createWorkerHandler({ docCompact: vi.fn(), writeLog: vi.fn() })

    expect(await handler({ Records: [record('m1', 'not json')] })).toEqual({
      batchItemFailures: [{ itemIdentifier: 'm1' }],
    })
  })

  it('returns a record whose job throws and keeps the others', async () => {
    const docCompact = vi.fn().mockRejectedValueOnce(new Error('boom')).mockResolvedValue(undefined)
    const handler = createWorkerHandler({ docCompact, writeLog: vi.fn() })

    const result = await handler({ Records: [record('m1', VALID), record('m2', VALID)] })

    expect(result).toEqual({ batchItemFailures: [{ itemIdentifier: 'm1' }] })
    expect(docCompact).toHaveBeenCalledTimes(2)
  })

  it('returns no failures for a handled doc.compact record', async () => {
    const docCompact = vi.fn().mockResolvedValue(undefined)
    const handler = createWorkerHandler({ docCompact, writeLog: vi.fn() })

    expect(await handler({ Records: [record('m1', VALID)] })).toEqual({ batchItemFailures: [] })
    expect(docCompact).toHaveBeenCalledWith(JSON.parse(VALID))
  })

  it('logs a failed job with ids and the error name and nothing from the payload or message', async () => {
    const logs: WorkerLogEntry[] = []
    const docCompact = vi.fn().mockRejectedValue(new TypeError('secret detail'))
    const handler = createWorkerHandler({ docCompact, writeLog: (entry) => logs.push(entry) })

    await handler({ Records: [record('m1', VALID)] })

    expect(logs).toEqual([
      {
        level: 'error',
        code: 'JOB_FAILED',
        messageId: 'm1',
        householdId: HH,
        docId: 'cal',
        errorName: 'TypeError',
      },
    ])
    expect(JSON.stringify(logs)).not.toContain('secret detail')
  })

  it('logs a body that does not parse with the message id only', async () => {
    const logs: WorkerLogEntry[] = []
    const handler = createWorkerHandler({
      docCompact: vi.fn(),
      writeLog: (entry) => logs.push(entry),
    })

    await handler({ Records: [record('m9', 'not json {"x":1}')] })

    expect(logs).toEqual([
      {
        level: 'error',
        code: 'JOB_BODY_INVALID',
        messageId: 'm9',
        householdId: null,
        docId: null,
        errorName: null,
      },
    ])
  })
})
