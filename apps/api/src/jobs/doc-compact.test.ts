import { describe, expect, it, vi, type Mock } from 'vitest'
import { handleDocCompactJob, type DocCompactDependencies } from './doc-compact'

const HH = 'hh_01HZX3K9M2Q7R8S5T6V0W1XY2Z'
const MESSAGE = { type: 'doc.compact', householdId: HH, docId: 'cal' }

function setup(result: { compacted: false } | { compacted: true; snapshotSeq: number }): {
  compact: Mock
  publish: Mock
  deps: DocCompactDependencies
} {
  const compact = vi.fn().mockResolvedValue(result)
  const publish = vi.fn().mockResolvedValue(undefined)
  return { compact, publish, deps: { compact, publishDocCompacted: publish } }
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
})
