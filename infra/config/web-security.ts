export const HSTS_MAX_AGE_SECONDS = 31536000

export const PERMISSIONS_POLICY = 'camera=(), microphone=(), geolocation=()'

export interface RealtimeHosts {
  realtimeHttpHost: string
  realtimeRealtimeHost: string
}

function exactHost(host: string): string {
  if (host.includes('*')) throw new Error(`connect-src host must not be a wildcard: ${host}`)
  return host
}

export function buildContentSecurityPolicy(hosts: RealtimeHosts): string {
  const http = exactHost(hosts.realtimeHttpHost)
  const realtime = exactHost(hosts.realtimeRealtimeHost)
  return [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    "manifest-src 'self'",
    "worker-src 'self'",
    `connect-src 'self' https://cognito-idp.us-east-1.amazonaws.com https://family-hub-dev.auth.us-east-1.amazoncognito.com https://${http} wss://${realtime}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; ')
}
