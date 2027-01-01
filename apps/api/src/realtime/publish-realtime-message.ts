import { Sha256 } from '@aws-crypto/sha256-js'
import { defaultProvider } from '@aws-sdk/credential-provider-node'
import { toChannelSegment } from '@family-hub/core'
import { SignatureV4 } from '@smithy/signature-v4'
import { z } from 'zod'
import { CHANNEL_NAMESPACE } from './realtime-config'
import type { RealtimeMessage, RealtimeStream } from './realtime-message'

export const MAX_EVENT_BYTES = 204_800
const DEFAULT_TIMEOUT_MS = 1500
const SERVICE = 'appsync'
const FAILED_CODE = 'REALTIME_PUBLISH_FAILED'

export interface RealtimeCredentials {
  accessKeyId: string
  secretAccessKey: string
  sessionToken?: string
}

export interface RealtimePublishLog {
  level: 'warn'
  requestId: string
  householdId: string
  route: 'realtime.publish'
  code: string
  cause: null
}

export interface PublishDependencies {
  fetch: typeof fetch
  credentials: () => Promise<RealtimeCredentials>
  writeLog: (entry: RealtimePublishLog) => void
  timeoutMs: number
}

export interface PublishInput {
  endpoint: string
  region: string
  householdId: string
  stream: RealtimeStream
  message: RealtimeMessage<string, unknown>
  requestId?: string | undefined
}

export function createPublishDependencies(
  writeLog: PublishDependencies['writeLog'],
): PublishDependencies {
  return {
    fetch: (input, init) => fetch(input, init),
    credentials: defaultProvider(),
    writeLog,
    timeoutMs: DEFAULT_TIMEOUT_MS,
  }
}

const UpdatePayloadSchema = z.looseObject({ update: z.string() })
const PublishResponseSchema = z.object({
  failed: z.array(z.looseObject({ code: z.string().optional() })).default([]),
})

function serialize(message: RealtimeMessage<string, unknown>): string {
  const text = JSON.stringify(message)
  if (Buffer.byteLength(text) <= MAX_EVENT_BYTES || message.type !== 'doc.update') return text
  const payload = UpdatePayloadSchema.safeParse(message.payload)
  if (!payload.success) return text
  return JSON.stringify({ ...message, payload: { ...payload.data, update: null } })
}

function failedCodeOf(body: unknown): string | null {
  const parsed = PublishResponseSchema.safeParse(body)
  if (!parsed.success) return FAILED_CODE
  const [first] = parsed.data.failed
  return first === undefined ? null : (first.code ?? FAILED_CODE)
}

async function send(input: PublishInput, deps: PublishDependencies): Promise<string | null> {
  const { endpoint, region, householdId, stream, message } = input
  const channel = `/${CHANNEL_NAMESPACE}/${toChannelSegment(householdId)}/${stream}`
  const body = JSON.stringify({ channel, events: [serialize(message)] })
  const signer = new SignatureV4({
    service: SERVICE,
    region,
    credentials: deps.credentials,
    sha256: Sha256,
  })
  const signed = await signer.sign({
    method: 'POST',
    protocol: 'https:',
    hostname: endpoint,
    path: '/event',
    headers: { host: endpoint, 'content-type': 'application/json' },
    body,
  })
  const response = await deps.fetch(`https://${endpoint}/event`, {
    method: 'POST',
    headers: signed.headers,
    body,
    signal: AbortSignal.timeout(deps.timeoutMs),
  })
  if (!response.ok) return `HTTP_${String(response.status)}`
  return failedCodeOf(await response.json())
}

async function withTimeout<T>(work: Promise<T>, timeoutMs: number): Promise<T> {
  let timer: NodeJS.Timeout | undefined
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error('publish_timeout'))
    }, timeoutMs)
  })
  return await Promise.race([work, timeout]).finally(() => {
    clearTimeout(timer)
  })
}

export async function publishRealtimeMessage(
  input: PublishInput,
  deps: PublishDependencies,
): Promise<void> {
  const code = await withTimeout(send(input, deps), deps.timeoutMs).catch(() => FAILED_CODE)
  if (code === null) return
  deps.writeLog({
    level: 'warn',
    requestId: input.requestId ?? crypto.randomUUID(),
    householdId: input.householdId,
    route: 'realtime.publish',
    code,
    cause: null,
  })
}
