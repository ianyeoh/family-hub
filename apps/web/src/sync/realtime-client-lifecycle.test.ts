import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FakeWebSocket, resetFakeWebSockets } from '../testing/fake-websocket'
import {
  build,
  connect,
  deferredAuth,
  firstSocket,
  socketAt,
} from '../testing/realtime-client-harness'

beforeEach(() => {
  resetFakeWebSockets()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('realtime client connection', () => {
  it('reports connecting, connected and disconnected', async () => {
    const { client, statuses } = build()
    client.start()
    const socket = await connect(await firstSocket())
    socket.receive({ type: 'subscribe_success', id: 'x' })
    socket.drop()

    expect(statuses).toEqual(['connecting', 'connected', 'disconnected'])
  })

  it('reconnects with the next delay after a close', async () => {
    vi.useFakeTimers()
    const { client } = build({ random: () => 0.5 })
    client.start()
    await vi.advanceTimersByTimeAsync(0)
    const delays = [1, 2, 4, 8, 16, 30, 30]
    for (const [index, seconds] of delays.entries()) {
      socketAt(index).drop()
      const wait = seconds * 1000 * 1.125
      await vi.advanceTimersByTimeAsync(wait - 1)
      expect(FakeWebSocket.instances).toHaveLength(index + 1)
      await vi.advanceTimersByTimeAsync(1)
      expect(FakeWebSocket.instances).toHaveLength(index + 2)
    }
  })

  it('resets the delay after a connected status', async () => {
    vi.useFakeTimers()
    const { client } = build()
    client.start()
    await vi.advanceTimersByTimeAsync(0)
    socketAt(0).drop()
    await vi.advanceTimersByTimeAsync(1000)
    socketAt(1).drop()
    await vi.advanceTimersByTimeAsync(2000)
    const third = socketAt(2)
    third.open()
    third.receive({ type: 'connection_ack' })
    await vi.advanceTimersByTimeAsync(0)
    third.receive({ type: 'subscribe_success', id: 'x' })
    third.drop()
    await vi.advanceTimersByTimeAsync(1000)

    expect(FakeWebSocket.instances).toHaveLength(4)
  })

  it('does not reconnect after stop', async () => {
    vi.useFakeTimers()
    const { client, statuses } = build()
    client.start()
    await vi.advanceTimersByTimeAsync(0)
    client.stop()
    await vi.advanceTimersByTimeAsync(60_000)

    expect(statuses).toEqual(['connecting'])

    expect(FakeWebSocket.instances).toHaveLength(1)
    expect(socketAt(0).closed).toBe(true)
  })

  it('retries when the auth header cannot be read', async () => {
    vi.useFakeTimers()
    const getAuthHeader = vi
      .fn<() => Promise<string>>()
      .mockRejectedValueOnce(new Error('no token'))
      .mockResolvedValue('Device fhd_abc')
    const { client, statuses } = build({ getAuthHeader })
    client.start()
    await vi.advanceTimersByTimeAsync(1000)

    expect(FakeWebSocket.instances).toHaveLength(1)
    expect(statuses).toContain('disconnected')
  })

  it('does not open a socket when stop is called during the reconnect delay', async () => {
    vi.useFakeTimers()
    const { client, statuses } = build()
    client.start()
    await vi.advanceTimersByTimeAsync(0)
    socketAt(0).drop()
    client.stop()
    await vi.advanceTimersByTimeAsync(60_000)

    expect(FakeWebSocket.instances).toHaveLength(1)
    expect(statuses).toEqual(['connecting', 'disconnected'])
  })

  it('does not open a socket when stop is called while the auth header is pending', async () => {
    const pending = deferredAuth()
    const { client, statuses } = build({ getAuthHeader: pending.getAuthHeader })
    client.start()
    client.stop()
    pending.resolveAll('Bearer jwt')
    await pending.settled()

    expect(FakeWebSocket.instances).toHaveLength(0)
    expect(statuses).toEqual(['connecting'])
  })

  it('keeps one open socket after start, stop and start before the auth header resolves', async () => {
    const pending = deferredAuth()
    const { client } = build({ getAuthHeader: pending.getAuthHeader })
    client.start()
    client.stop()
    client.start()
    pending.resolveAll('Bearer jwt')
    await pending.settled()

    expect(FakeWebSocket.instances.filter((socket) => !socket.closed)).toHaveLength(1)
  })

  it('connects once when start is called twice', async () => {
    const getAuthHeader = vi.fn<() => Promise<string>>(() => Promise.resolve('Bearer jwt'))
    const { client, statuses } = build({ getAuthHeader })
    client.start()
    client.start()
    await firstSocket()

    expect(FakeWebSocket.instances).toHaveLength(1)
    expect(getAuthHeader).toHaveBeenCalledTimes(1)
    expect(statuses).toEqual(['connecting'])
  })
})
