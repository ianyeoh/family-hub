import { afterEach, describe, expect, it, vi } from 'vitest'
import { createBrowserSocket } from './realtime-socket'

class StubWebSocket {
  static last: StubWebSocket | null = null
  onopen: (() => void) | null = null
  onmessage: ((event: { data: unknown }) => void) | null = null
  onclose: (() => void) | null = null
  onerror: (() => void) | null = null
  sent: string[] = []
  closed = false

  constructor(
    readonly url: string,
    readonly protocols: string[],
  ) {
    StubWebSocket.last = this
  }

  send(data: string): void {
    this.sent.push(data)
  }

  close(): void {
    this.closed = true
  }
}

function stub(): StubWebSocket {
  if (StubWebSocket.last === null) throw new Error('no socket')
  return StubWebSocket.last
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('browser socket', () => {
  it('forwards events, string frames and calls', () => {
    vi.stubGlobal('WebSocket', StubWebSocket)
    const socket = createBrowserSocket('wss://rt.example.com', ['a', 'b'])
    const events: string[] = []
    socket.onopen = (): void => {
      events.push('open')
    }
    socket.onclose = (): void => {
      events.push('close')
    }
    socket.onerror = (): void => {
      events.push('error')
    }
    socket.onmessage = (event): void => {
      events.push(event.data)
    }

    stub().onopen?.()
    stub().onmessage?.({ data: 'frame' })
    stub().onmessage?.({ data: new ArrayBuffer(1) })
    stub().onerror?.()
    stub().onclose?.()
    socket.send('out')
    socket.close()

    expect(events).toEqual(['open', 'frame', 'error', 'close'])
    expect(stub().sent).toEqual(['out'])
    expect(stub().closed).toBe(true)
    expect(stub().protocols).toEqual(['a', 'b'])
  })
})
