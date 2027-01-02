import type { RealtimeMessage } from '@family-hub/core'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FakeWebSocket, resetFakeWebSockets } from '../testing/fake-websocket'
import {
  createRealtimeClient,
  type RealtimeClient,
  type RealtimeClientOptions,
} from './realtime-client'

const HOUSEHOLD = 'hh_01JA0000000000000000000000'
const OTHER = 'hh_01JB0000000000000000000000'
const CHANNEL = '/household/hh-01JA0000000000000000000000/*'

function envelope(hhId: string): RealtimeMessage {
  return {
    v: 1,
    id: 'm1',
    type: 'entity.changed',
    at: '2027-01-02T00:00:00.000Z',
    hhId,
    payload: { entity: 'list', id: 'lst_1', change: 'updated' },
  }
}

function build(overrides: Partial<RealtimeClientOptions> = {}): {
  client: RealtimeClient
  messages: unknown[]
  statuses: string[]
} {
  const messages: unknown[] = []
  const statuses: string[] = []
  const client = createRealtimeClient({
    config: { realtimeHttpHost: 'http.example.com', realtimeRealtimeHost: 'rt.example.com' },
    householdId: HOUSEHOLD,
    getAuthHeader: () => Promise.resolve('Bearer jwt'),
    onMessage: (message): void => {
      messages.push(message)
    },
    onStatus: (status): void => {
      statuses.push(status)
    },
    createSocket: (url, protocols) => new FakeWebSocket(url, protocols),
    random: () => 0,
    fetch: () => Promise.resolve(new Response('{}', { status: 200 })),
    ...overrides,
  })
  return { client, messages, statuses }
}

function socketAt(index: number): FakeWebSocket {
  const socket = FakeWebSocket.instances[index]
  if (socket === undefined) throw new Error('no socket')
  return socket
}

async function connect(socket: FakeWebSocket): Promise<FakeWebSocket> {
  socket.open()
  socket.receive({ type: 'connection_ack' })
  await vi.waitFor(() => {
    expect(socket.sent.length).toBe(2)
  })
  return socket
}

async function firstSocket(): Promise<FakeWebSocket> {
  await vi.waitFor(() => {
    expect(FakeWebSocket.instances.length).toBeGreaterThan(0)
  })
  return socketAt(0)
}

beforeEach(() => {
  resetFakeWebSockets()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('realtime client', () => {
  it('subscribes to the household channel after connection_ack', async () => {
    const { client } = build()
    client.start()
    const socket = await firstSocket()

    expect(socket.url).toBe('wss://rt.example.com/event/realtime')
    expect(socket.protocols[0]).toBe('aws-appsync-event-ws')
    const encoded = (socket.protocols[1] ?? '').replace('header-', '')
    expect(JSON.parse(atob(encoded.replace(/-/g, '+').replace(/_/g, '/')))).toEqual({
      host: 'http.example.com',
      Authorization: 'Bearer jwt',
    })
    socket.open()
    expect(socket.sent).toEqual([{ type: 'connection_init' }])
    expect(socket.sent).toHaveLength(1)
    socket.receive({ type: 'connection_ack' })
    await vi.waitFor(() => {
      expect(socket.sent).toHaveLength(2)
    })
    expect(socket.sent[1]).toMatchObject({
      type: 'subscribe',
      channel: CHANNEL,
      authorization: { Authorization: 'Bearer jwt', host: 'http.example.com' },
    })
  })

  it('delivers a message for the household and drops the rest', async () => {
    const { client, messages } = build()
    client.start()
    const socket = await connect(await firstSocket())

    socket.receive({ type: 'data', id: 's', event: JSON.stringify(envelope(HOUSEHOLD)) })
    socket.receive({ type: 'data', id: 's', event: JSON.stringify({ nope: true }) })
    socket.receive({ type: 'data', id: 's', event: 'not json' })
    socket.receive({ type: 'ka' })

    expect(messages).toEqual([envelope(HOUSEHOLD)])
  })

  it('drops a message for another household', async () => {
    const { client, messages } = build()
    client.start()
    const socket = await connect(await firstSocket())

    socket.receive({ type: 'data', id: 's', event: JSON.stringify(envelope(OTHER)) })

    expect(messages).toEqual([])
  })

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

  it('publish accepts only the presence stream', async () => {
    const fetchMock = vi.fn<typeof fetch>(() => Promise.resolve(new Response('{}')))
    const { client } = build({ fetch: fetchMock })
    const message = envelope(HOUSEHOLD)
    const untyped: {
      publish(request: { stream: string; message: RealtimeMessage }): Promise<void>
    } = client

    await client.publish({ stream: 'presence', message })
    const rejected = untyped.publish({ stream: 'docs', message })

    await expect(rejected).rejects.toThrow('VALIDATION_FAILED')
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0] ?? []
    expect(url).toBe('https://http.example.com/event')
    expect(init?.method).toBe('POST')
    expect(init?.headers).toMatchObject({ Authorization: 'Bearer jwt' })
    expect(JSON.parse(typeof init?.body === 'string' ? init.body : '')).toEqual({
      channel: '/household/hh-01JA0000000000000000000000/presence',
      events: [JSON.stringify(message)],
    })
  })

  it('fails publish when the endpoint rejects', async () => {
    const { client } = build({ fetch: () => Promise.resolve(new Response('no', { status: 401 })) })

    await expect(
      client.publish({ stream: 'presence', message: envelope(HOUSEHOLD) }),
    ).rejects.toThrow('SERVICE_UNAVAILABLE')
  })
})
