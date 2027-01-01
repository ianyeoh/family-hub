import { describe, expect, it, vi, type Mock } from 'vitest'
import { handleDocCompactJob, type DocCompactDependencies } from './doc-compact'

const NOW = '2026-03-04T23:59:30.000Z'

const HH = 'hh_01HZX3K9M2Q7R8S5T6V0W1XY2Z'
const MESSAGE = { type: 'doc.compact', householdId: HH, docId: 'cal' }

function setup(result: { compacted: false } | { compacted: true; snapshotSeq: number }): {
  compact: Mock
  publish: Mock
  copy: Mock
  deps: DocCompactDependencies
} {
  const compact = vi.fn().mockResolvedValue(result)
  const publish = vi.fn().mockResolvedValue(undefined)
  const copy = vi.fn().mockResolvedValue(undefined)
  const clock = { now: (): string => NOW }
  return {
    compact,
    publish,
    copy,
    deps: { compact, publishDocCompacted: publish, copyDailySnapshot: copy, clock },
  }
}

describe('handleDocCompactJob', () => {
  it('publishes doc.compacted after a compaction', async () => {
    const { compact, publish, deps } = setup({ compacted: true, snapshotSeq: 250 })

    await handleDocCompactJob(MESSAGE, deps)

    expect(compact).toHaveBeenCalledWith({ householdId: HH, docId: 'cal' })
    expect(publish).toHaveBeenCalledExactlyOnceWith({
      householdId: HH,
      docId: 'cal',
      snapshotSeq: 250,
    })
  })

  it('publishes nothing when no compaction happened', async () => {
    const { publish, deps } = setup({ compacted: false })

    await handleDocCompactJob(MESSAGE, deps)

    expect(publish).not.toHaveBeenCalled()
  })

  it('rejects a message outside the schema without compacting', async () => {
    const { compact, deps } = setup({ compacted: false })

    await expect(handleDocCompactJob({ type: 'nope' }, deps)).rejects.toThrow()
    expect(compact).not.toHaveBeenCalled()
  })

  it('copies nothing when the job is not forced', async () => {
    const { copy, deps } = setup({ compacted: true, snapshotSeq: 250 })

    await handleDocCompactJob(MESSAGE, deps)

    expect(copy).not.toHaveBeenCalled()
  })

  it('asks for a forced compaction when force is true', async () => {
    const { compact, deps } = setup({ compacted: false })

    await handleDocCompactJob({ ...MESSAGE, force: true }, deps)

    expect(compact).toHaveBeenCalledWith({ householdId: HH, docId: 'cal', force: true })
  })

  it('copies the snapshot for the UTC date of today when force is true and it compacted', async () => {
    const { copy, publish, deps } = setup({ compacted: true, snapshotSeq: 3 })

    await handleDocCompactJob({ ...MESSAGE, force: true }, deps)

    expect(publish).toHaveBeenCalledOnce()
    expect(copy).toHaveBeenCalledExactlyOnceWith({
      householdId: HH,
      docId: 'cal',
      date: '2026-03-04',
    })
  })

  it('copies the snapshot when force is true and nothing compacted', async () => {
    const { copy, deps } = setup({ compacted: false })

    await handleDocCompactJob({ ...MESSAGE, force: true }, deps)

    expect(copy).toHaveBeenCalledOnce()
  })

  it('fails the job when the copy fails so the queue retries it', async () => {
    const { copy, deps } = setup({ compacted: false })
    copy.mockRejectedValue(new Error('s3 down'))

    await expect(handleDocCompactJob({ ...MESSAGE, force: true }, deps)).rejects.toThrow('s3 down')
  })
})
