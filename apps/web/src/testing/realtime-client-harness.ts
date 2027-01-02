import type { RealtimeMessage } from '@family-hub/core'
import { expect, vi } from 'vitest'
import {
  createRealtimeClient,
  type RealtimeClient,
  type RealtimeClientOptions,
} from '../sync/realtime-client'
import { FakeWebSocket } from './fake-websocket'

export const HOUSEHOLD = 'hh_01JA0000000000000000000000'
export const OTHER = 'hh_01JB0000000000000000000000'
export const CHANNEL = '/household/hh-01JA0000000000000000000000/*'

export function envelope(hhId: string): RealtimeMessage {
  return {
    v: 1,
    id: 'm1',
    type: 'entity.changed',
    at: '2027-01-02T00:00:00.000Z',
    hhId,
    payload: { entity: 'list', id: 'lst_1', change: 'updated' },
  }
}

export function build(overrides: Partial<RealtimeClientOptions> = {}): {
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

export function socketAt(index: number): FakeWebSocket {
  const socket = FakeWebSocket.instances[index]
  if (socket === undefined) throw new Error('no socket')
  return socket
}

export async function connect(socket: FakeWebSocket): Promise<FakeWebSocket> {
  socket.open()
  socket.receive({ type: 'connection_ack' })
  await vi.waitFor(() => {
    expect(socket.sent.length).toBe(2)
  })
  return socket
}

export async function firstSocket(): Promise<FakeWebSocket> {
  await vi.waitFor(() => {
    expect(FakeWebSocket.instances.length).toBeGreaterThan(0)
  })
  return socketAt(0)
}

export function deferredAuth(): {
  getAuthHeader: () => Promise<string>
  resolveAll: (value: string) => void
  settled: () => Promise<void>
} {
  const resolvers: ((value: string) => void)[] = []
  return {
    getAuthHeader: () =>
      new Promise<string>((resolve) => {
        resolvers.push(resolve)
      }),
    resolveAll(value): void {
      for (const resolve of resolvers) resolve(value)
    },
    settled: () =>
      new Promise<void>((resolve) => {
        setTimeout(resolve, 0)
      }),
  }
}
