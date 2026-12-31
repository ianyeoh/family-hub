import { createHash } from 'node:crypto'

// Throwaway spike code (FH-32). Not for main.
type AuthEvent = {
  authorizationToken?: string
  requestContext?: { operation?: string; channel?: string; [k: string]: unknown }
  [k: string]: unknown
}

const hashes: Record<string, string> = JSON.parse(process.env.FH_SPIKE_DEVICE_TOKEN_HASHES ?? '{}')

function redact(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(redact)
  if (v && typeof v === 'object') {
    return Object.fromEntries(
      Object.entries(v).map(([k, val]) => [k, /token|authorization$/i.test(k) ? '[redacted]' : redact(val)]),
    )
  }
  return v
}

function household(token: string | undefined): string | undefined {
  if (!token?.startsWith('fhd_')) return undefined
  const hash = createHash('sha256').update(token.slice(4)).digest('hex')
  return Object.hasOwn(hashes, hash) ? hashes[hash] : undefined
}

export const handler = async (event: AuthEvent) => {
  console.log(JSON.stringify({ incoming: redact(event) }))
  const hh = household(event.authorizationToken)
  const op = event.requestContext?.operation
  const channel = event.requestContext?.channel ?? ''
  let allow = false
  if (hh) {
    // Channel segments cannot hold '_' (AppSync: Invalid Channel Format), so hh_<ULID> is written hh-<ULID>.
    const seg = hh.replace('_', '-')
    if (op === 'EVENT_CONNECT') allow = true
    else if (op === 'EVENT_SUBSCRIBE') allow = channel.startsWith(`/household/${seg}/`)
    else if (op === 'EVENT_PUBLISH') allow = channel === `/household/${seg}/presence`
  }
  console.log(JSON.stringify({ decision: { op, allow } }))
  return { isAuthorized: allow, ttlOverride: 60 }
}
