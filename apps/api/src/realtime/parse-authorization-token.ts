import { MAX_TOKEN_LENGTH } from './realtime-config'

export type ParsedToken = { kind: 'member'; jwt: string } | { kind: 'device'; secret: string }

const MEMBER_PATTERN = /^Bearer ([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/
const DEVICE_PATTERN = /^Device fhd_([A-Za-z0-9_-]{1,128})$/

export function parseAuthorizationToken(value: string | undefined): ParsedToken | null {
  if (value === undefined || value.length > MAX_TOKEN_LENGTH) return null
  const jwt = MEMBER_PATTERN.exec(value)?.[1]
  if (jwt !== undefined) return { kind: 'member', jwt }
  const secret = DEVICE_PATTERN.exec(value)?.[1]
  return secret === undefined ? null : { kind: 'device', secret }
}
