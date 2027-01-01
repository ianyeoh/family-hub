import { describe, expect, it, vi } from 'vitest'
import { createRealtimePublishers } from './create-realtime-publishers'

const HH = 'hh_01HZX3K9M2Q7R8S5T6V0W1XY2Z'
const AT = '2026-01-01T00:00:00.000Z'

function setup(): {
  publish: ReturnType<typeof vi.fn>
  publishers: ReturnType<typeof createRealtimePublishers>
} {
  const publish = vi.fn().mockResolvedValue(undefined)
  const publishers = createRealtimePublishers({
    publish,
    clock: { now: () => AT },
    newMessageId: () => 'msg-1',
  })
  return { publish, publishers }
}

describe('createRealtimePublishers', () => {
  it('publishes a doc.update envelope on the docs stream', async () => {
    const { publish, publishers } = setup()

    await publishers.publishDocUpdate(
      {
        householdId: HH,
        docId: 'cal',
        seq: 4,
        update: 'AQID',
        byMemberId: null,
        clientId: 'cli-1',
      },
      { requestId: 'req-1' },
    )

    expect(publish).toHaveBeenCalledExactlyOnceWith({
      householdId: HH,
      stream: 'docs',
      requestId: 'req-1',
      message: {
        v: 1,
        id: 'msg-1',
        type: 'doc.update',
        at: AT,
        hhId: HH,
        payload: { docId: 'cal', seq: 4, update: 'AQID', byMemberId: null, clientId: 'cli-1' },
      },
    })
  })

  it('publishes a doc.compacted envelope on the docs stream', async () => {
    const { publish, publishers } = setup()

    await publishers.publishDocCompacted({ householdId: HH, docId: 'cal', snapshotSeq: 250 })

    expect(publish).toHaveBeenCalledExactlyOnceWith({
      householdId: HH,
      stream: 'docs',
      requestId: undefined,
      message: {
        v: 1,
        id: 'msg-1',
        type: 'doc.compacted',
        at: AT,
        hhId: HH,
        payload: { docId: 'cal', snapshotSeq: 250 },
      },
    })
  })
})

describe('createRealtimePublishers entity changes', () => {
  it('publishes an entity.changed envelope on the entities stream', async () => {
    const { publish, publishers } = setup()

    await publishers.publishEntityChanged({
      householdId: HH,
      entity: 'list',
      id: 'lst_01HZX3K9M2Q7R8S5T6V0W1XY2Z',
      change: 'updated',
    })

    expect(publish).toHaveBeenCalledExactlyOnceWith({
      householdId: HH,
      stream: 'entities',
      requestId: undefined,
      message: {
        v: 1,
        id: 'msg-1',
        type: 'entity.changed',
        at: AT,
        hhId: HH,
        payload: { entity: 'list', id: 'lst_01HZX3K9M2Q7R8S5T6V0W1XY2Z', change: 'updated' },
      },
    })
  })
})
