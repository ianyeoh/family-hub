import { vi } from 'vitest'
import { z } from 'zod'
import {
  publishRealtimeMessage,
  type PublishDependencies,
  type RealtimePublishLog,
} from './publish-realtime-message'
import type { RealtimeMessage } from './realtime-message'

export const HH = 'hh_01HZX3K9M2Q7R8S5T6V0W1XY2Z'
const BodySchema = z.object({ channel: z.string(), events: z.array(z.string()) })
const SentSchema = z.looseObject({
  payload: z.looseObject({ update: z.string().nullable(), seq: z.number() }),
})
export const ENDPOINT = 'abc123.appsync-api.us-east-1.amazonaws.com'
export const OVER_LIMIT = 204_800

interface DocUpdatePayload {
  docId: string
  seq: number
  update: string | null
  byMemberId: string | null
  clientId: string
}

export function docUpdate(update: string): RealtimeMessage<'doc.update', DocUpdatePayload> {
  return {
    v: 1,
    id: 'msg-1',
    type: 'doc.update',
    at: '2026-01-01T00:00:00.000Z',
    hhId: HH,
    payload: { docId: 'cal', seq: 7, update, byMemberId: null, clientId: 'cli-1' },
  }
}

export type FetchMock = ReturnType<typeof vi.fn<typeof globalThis.fetch>>

export function setup(respond: () => Promise<Response>): {
  fetch: FetchMock
  logs: RealtimePublishLog[]
  deps: PublishDependencies
} {
  const fetch = vi.fn<typeof globalThis.fetch>(respond)
  const logs: RealtimePublishLog[] = []
  const deps: PublishDependencies = {
    fetch,
    credentials: () =>
      Promise.resolve({ accessKeyId: 'AKIDEXAMPLE', secretAccessKey: 'secret-example-key' }),
    writeLog: (entry) => logs.push(entry),
    timeoutMs: 1500,
  }
  return { fetch, logs, deps }
}

export const ok = (): Promise<Response> =>
  Promise.resolve(Response.json({ successful: [{ identifier: 'x', index: 0 }], failed: [] }))

export async function publish(
  deps: PublishDependencies,
  message: RealtimeMessage<string, unknown> = docUpdate('AQID'),
): Promise<void> {
  await publishRealtimeMessage(
    {
      endpoint: ENDPOINT,
      region: 'us-east-1',
      householdId: HH,
      stream: 'docs',
      message,
      requestId: 'req-1',
    },
    deps,
  )
}

export function requestOf(fetch: FetchMock): { url: string; init: RequestInit } {
  const [url, init] = fetch.mock.calls[0] ?? []
  return { url: typeof url === 'string' ? url : '', init: init ?? {} }
}

export function bodyOf(fetch: FetchMock): z.infer<typeof BodySchema> {
  const { body } = requestOf(fetch).init
  return BodySchema.parse(JSON.parse(typeof body === 'string' ? body : ''))
}

export function sentOf(fetch: FetchMock): z.infer<typeof SentSchema> {
  return SentSchema.parse(JSON.parse(bodyOf(fetch).events[0] ?? ''))
}
