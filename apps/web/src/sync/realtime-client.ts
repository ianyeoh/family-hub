import { AppError, type RealtimeMessage } from '@family-hub/core'
import {
  channelFor,
  parseEvent,
  parseFrame,
  socketProtocols,
  socketUrl,
  subscribeFrame,
  type RealtimeHosts,
} from './realtime-protocol'
import { reconnectDelayMs } from './reconnect-delay'
import { createBrowserSocket, type CreateSocket, type RealtimeSocket } from './realtime-socket'

export type RealtimeStatus = 'connecting' | 'connected' | 'disconnected'

export interface RealtimeClientOptions {
  config: RealtimeHosts
  householdId: string
  getAuthHeader: () => Promise<string>
  onMessage: (message: RealtimeMessage) => void
  onStatus: (status: RealtimeStatus) => void
  createSocket?: CreateSocket
  random?: () => number
  fetch?: typeof fetch
}

export interface PublishRequest {
  stream: 'presence'
  message: RealtimeMessage
}

export interface RealtimeClient {
  start(): void
  stop(): void
  publish(request: PublishRequest): Promise<void>
}

export function createRealtimeClient(options: RealtimeClientOptions): RealtimeClient {
  const { config, householdId, getAuthHeader, onMessage, onStatus } = options
  channelFor(householdId, '*')
  const createSocket = options.createSocket ?? createBrowserSocket
  const random = options.random ?? Math.random
  const send: typeof fetch =
    options.fetch ?? ((input, init): Promise<Response> => window.fetch(input, init))
  let socket: RealtimeSocket | null = null
  let timer: ReturnType<typeof setTimeout> | null = null
  let attempt = 0
  let running = false
  let generation = 0

  function scheduleReconnect(): void {
    onStatus('disconnected')
    timer = setTimeout(connect, reconnectDelayMs(attempt, random))
    attempt += 1
  }

  function attach(next: RealtimeSocket, authorization: string): void {
    let closed = false
    const handleClose = (): void => {
      if (closed || socket !== next) return
      closed = true
      socket = null
      scheduleReconnect()
    }
    next.onopen = (): void => {
      next.send(JSON.stringify({ type: 'connection_init' }))
    }
    next.onclose = handleClose
    next.onerror = (): void => {
      next.close()
    }
    next.onmessage = (event): void => {
      if (socket !== next) return
      const frame = parseFrame(event.data)
      if (frame.type === 'connection_ack') {
        next.send(subscribeFrame(config, householdId, authorization))
      } else if (frame.type === 'subscribe_success') {
        attempt = 0
        onStatus('connected')
      } else if (frame.type === 'subscribe_error') {
        next.close()
      } else if (frame.type === 'data') {
        const message = parseEvent(frame.event, householdId)
        if (message !== null) onMessage(message)
      }
    }
  }

  function connect(): void {
    timer = null
    generation += 1
    const mine = generation
    onStatus('connecting')
    getAuthHeader().then(
      (authorization): void => {
        if (mine !== generation) return
        const next = createSocket(socketUrl(config), socketProtocols(config, authorization))
        socket = next
        attach(next, authorization)
      },
      (): void => {
        if (mine === generation) scheduleReconnect()
      },
    )
  }

  return {
    start(): void {
      if (running) return
      running = true
      connect()
    },
    stop(): void {
      running = false
      generation += 1
      if (timer !== null) clearTimeout(timer)
      timer = null
      const current = socket
      socket = null
      current?.close()
    },
    async publish(request): Promise<void> {
      const stream: string = request.stream
      if (stream !== 'presence') throw new AppError('VALIDATION_FAILED')
      const authorization = await getAuthHeader()
      const response = await send(`https://${config.realtimeHttpHost}/event`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: authorization },
        body: JSON.stringify({
          channel: channelFor(householdId, stream),
          events: [JSON.stringify(request.message)],
        }),
      })
      if (!response.ok) throw new AppError('SERVICE_UNAVAILABLE')
    },
  }
}
