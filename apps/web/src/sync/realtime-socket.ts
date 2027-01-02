export interface RealtimeSocket {
  onopen: (() => void) | null
  onmessage: ((event: { data: string }) => void) | null
  onclose: (() => void) | null
  onerror: (() => void) | null
  send(data: string): void
  close(): void
}

export type CreateSocket = (url: string, protocols: string[]) => RealtimeSocket

export const createBrowserSocket: CreateSocket = (url, protocols) => {
  const socket = new WebSocket(url, protocols)
  const wrapper: RealtimeSocket = {
    onopen: null,
    onmessage: null,
    onclose: null,
    onerror: null,
    send: (data) => {
      socket.send(data)
    },
    close: () => {
      socket.close()
    },
  }
  socket.onopen = (): void => {
    wrapper.onopen?.()
  }
  socket.onmessage = (event): void => {
    if (typeof event.data === 'string') wrapper.onmessage?.({ data: event.data })
  }
  socket.onclose = (): void => {
    wrapper.onclose?.()
  }
  socket.onerror = (): void => {
    wrapper.onerror?.()
  }
  return wrapper
}
