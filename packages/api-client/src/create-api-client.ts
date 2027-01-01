import { isRole, type ErrorCode, type Role } from '@family-hub/core'

export type SessionResponse = {
  userId: string
  householdId: string | null
  memberId: string | null
  role: Role | null
  permissions: string[]
}

export type HttpResponse = {
  ok: boolean
  status: number
  json: () => Promise<unknown>
}

export type HttpFetch = (
  url: string,
  init: { headers: Record<string, string> },
) => Promise<HttpResponse>

export type ApiClientOptions = {
  baseUrl: string
  fetch: HttpFetch
  getAccessToken: () => Promise<string>
  clientId: string
}

export type ApiClient = { getSession: () => Promise<SessionResponse> }

export class ApiError extends Error {
  readonly status: number | null
  readonly code: ErrorCode

  constructor(status: number | null, code: ErrorCode) {
    super(code)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isNullableString(value: unknown): value is string | null {
  return value === null || typeof value === 'string'
}

export function parseSession(value: unknown): SessionResponse | null {
  if (!isRecord(value)) return null
  const { userId, householdId, memberId, role, permissions } = value
  if (typeof userId !== 'string') return null
  if (!isNullableString(householdId) || !isNullableString(memberId)) return null
  if (role !== null && !isRole(role)) return null
  if (!Array.isArray(permissions) || !permissions.every((entry) => typeof entry === 'string')) {
    return null
  }
  return { userId, householdId, memberId, role, permissions }
}

async function readCode(response: HttpResponse): Promise<ErrorCode> {
  const body: unknown = await response.json().catch(() => null)
  if (isRecord(body) && body['code'] === 'TOKEN_EXPIRED') return 'TOKEN_EXPIRED'
  if (isRecord(body) && body['code'] === 'UNAUTHENTICATED') return 'UNAUTHENTICATED'
  return 'INTERNAL'
}

export function createApiClient(options: ApiClientOptions): ApiClient {
  async function send(path: string): Promise<HttpResponse> {
    const accessToken = await options.getAccessToken()
    return options
      .fetch(`${options.baseUrl}${path}`, {
        headers: { Authorization: `Bearer ${accessToken}`, 'X-Client-Id': options.clientId },
      })
      .catch(() => {
        throw new ApiError(null, 'NETWORK')
      })
  }

  async function getSession(): Promise<SessionResponse> {
    const response = await send('/api/session')
    if (!response.ok) throw new ApiError(response.status, await readCode(response))
    const session = parseSession(await response.json().catch(() => null))
    if (session === null) throw new ApiError(response.status, 'INTERNAL')
    return session
  }

  return { getSession }
}
