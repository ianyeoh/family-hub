import type { RealtimeHosts } from '../sync/realtime-protocol'
import type { WebConfig } from './load-web-config'

export function readRealtimeHosts(
  config: Pick<WebConfig, 'realtimeHttpHost' | 'realtimeRealtimeHost'>,
): RealtimeHosts | null {
  const { realtimeHttpHost, realtimeRealtimeHost } = config
  if (realtimeHttpHost === undefined || realtimeRealtimeHost === undefined) return null
  return { realtimeHttpHost, realtimeRealtimeHost }
}
