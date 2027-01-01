import { describe, expect, it } from 'vitest'
import { OVER_LIMIT, bodyOf, docUpdate, ok, publish, sentOf, setup } from './publish-realtime-kit'

describe('publishRealtimeMessage payload size', () => {
  it('sends update null when the serialized message is over 200 KB', async () => {
    const { fetch, deps, logs } = setup(ok)

    await publish(deps, docUpdate('A'.repeat(OVER_LIMIT)))

    const sent = sentOf(fetch)
    expect(sent.payload.update).toBeNull()
    expect(sent.payload.seq).toBe(7)
    expect(logs).toEqual([])
  })

  it('keeps the update when the serialized message is under 200 KB', async () => {
    const { fetch, deps } = setup(ok)

    await publish(deps, docUpdate('A'.repeat(150_000)))

    const sent = sentOf(fetch)
    expect(sent.payload.update).toHaveLength(150_000)
  })

  it('leaves a message of another type untouched when it is over 200 KB', async () => {
    const { fetch, deps } = setup(ok)
    const message = {
      ...docUpdate(''),
      type: 'entity.changed',
      payload: { update: 'A'.repeat(OVER_LIMIT) },
    }

    await publish(deps, message)

    expect(bodyOf(fetch).events[0]).toBe(JSON.stringify(message))
  })

  it('leaves a doc.update without an update string untouched when it is over 200 KB', async () => {
    const { fetch, deps } = setup(ok)
    const message = { ...docUpdate(''), payload: { docId: 'cal', note: 'A'.repeat(OVER_LIMIT) } }

    await publish(deps, message)

    expect(bodyOf(fetch).events[0]).toBe(JSON.stringify(message))
  })
})
