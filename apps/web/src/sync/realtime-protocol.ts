import { RealtimeMessageSchema, toChannelSegment, type RealtimeMessage } from '@family-hub/core'

export const SUBPROTOCOL = 'aws-appsync-event-ws'
const CHANNEL_NAMESPACE = 'household'

export interface RealtimeHosts {
  realtimeHttpHost: string
  realtimeRealtimeHost: string
}

function base64Url(text: string): string {
  return btoa(text).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export function socketUrl(config: RealtimeHosts): string {
  return `wss://${config.realtimeRealtimeHost}/event/realtime`
}

export function socketProtocols(config: RealtimeHosts, authorization: string): string[] {
  const header = { host: config.realtimeHttpHost, Authorization: authorization }
  return [SUBPROTOCOL, `header-${base64Url(JSON.stringify(header))}`]
}

export function channelFor(householdId: string, stream: string): string {
  return `/${CHANNEL_NAMESPACE}/${toChannelSegment(householdId)}/${stream}`
}

export function subscribeFrame(
  config: RealtimeHosts,
  householdId: string,
  authorization: string,
): string {
  return JSON.stringify({
    type: 'subscribe',
    id: crypto.randomUUID(),
    channel: channelFor(householdId, '*'),
    authorization: { Authorization: authorization, host: config.realtimeHttpHost },
  })
}

export function parseFrame(raw: string): { type?: unknown; event?: unknown } {
  try {
    const frame: unknown = JSON.parse(raw)
    return typeof frame === 'object' && frame !== null ? frame : {}
  } catch {
    return {}
  }
}

export function parseEvent(event: unknown, householdId: string): RealtimeMessage | null {
  if (typeof event !== 'string') return null
  try {
    const parsed = RealtimeMessageSchema.safeParse(JSON.parse(event))
    return parsed.success && parsed.data.hhId === householdId ? parsed.data : null
  } catch {
    return null
  }
}
