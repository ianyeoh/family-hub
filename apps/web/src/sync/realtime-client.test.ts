import type { RealtimeMessage } from '@family-hub/core'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { resetFakeWebSockets } from '../testing/fake-websocket'
import {
  build,
  connect,
  envelope,
  firstSocket,
  CHANNEL,
  HOUSEHOLD,
  OTHER,
} from '../testing/realtime-client-harness'

beforeEach(() => {
  resetFakeWebSockets()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('realtime client messages', () => {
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

  it('drops a message with the right household and a broken envelope', async () => {
    const { client, messages } = build()
    client.start()
    const socket = await connect(await firstSocket())
    const broken = { ...envelope(HOUSEHOLD), v: 2 }
    const withoutId: Record<string, unknown> = { ...envelope(HOUSEHOLD) }
    delete withoutId.id

    socket.receive({ type: 'data', id: 's', event: JSON.stringify(broken) })
    socket.receive({ type: 'data', id: 's', event: JSON.stringify(withoutId) })

    expect(messages).toEqual([])
  })

  it('closes the socket when the subscription is refused', async () => {
    const { client } = build()
    client.start()
    const socket = await connect(await firstSocket())
    socket.receive({ type: 'subscribe_error', id: 'x' })

    expect(socket.closed).toBe(true)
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

describe('realtime client guards', () => {
  it('rejects a malformed household id when the client is created', () => {
    expect(() => build({ householdId: 'x' })).toThrow()
  })

  it('ignores a message from a socket that was replaced', async () => {
    const { client, messages } = build()
    client.start()
    const socket = await connect(await firstSocket())
    client.stop()

    socket.receive({ type: 'data', id: 's', event: JSON.stringify(envelope(HOUSEHOLD)) })

    expect(messages).toEqual([])
  })
})
