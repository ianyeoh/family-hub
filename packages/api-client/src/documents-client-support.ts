import {
  createDocumentsClient,
  type DocumentsClient,
  type DocumentsFetch,
} from './documents-client'
import type { HttpResponse } from './create-api-client'

export type Call = { url: string; method: string; headers: Record<string, string>; body?: string }

export function fakeFetch(respond: (call: Call) => HttpResponse): {
  fetch: DocumentsFetch
  calls: Call[]
} {
  const calls: Call[] = []
  const fetch: DocumentsFetch = (url, init) => {
    const call = { url, ...init }
    calls.push(call)
    return Promise.resolve(respond(call))
  }
  return { fetch, calls }
}

export function json(status: number, body: unknown): HttpResponse {
  return { ok: status >= 200 && status < 300, status, json: () => Promise.resolve(body) }
}

export function notJson(status: number): HttpResponse {
  return { ok: false, status, json: () => Promise.reject(new SyntaxError('not json')) }
}

export function errorBody(code: string): unknown {
  return { error: { code, message: 'x', requestId: 'req_1' } }
}

export const STATE = { docId: 'cal', seq: 2, snapshotSeq: 0, snapshot: null, updates: [] }
export const UPDATES = { seq: 3, snapshotSeq: 0, updates: [{ seq: 3, update: 'AQID' }] }
export const APPENDED = { seq: 4, openItemCount: null }

export function clientFor(
  fetch: DocumentsFetch,
  getAuthHeader: () => Promise<string> = () => Promise.resolve('Bearer tok'),
  baseUrl = 'https://app.test',
): DocumentsClient {
  return createDocumentsClient({
    fetch,
    baseUrl,
    getAuthHeader,
    clientId: 'cli_1',
  })
}

export async function failure(run: () => Promise<unknown>): Promise<unknown> {
  return run().then(
    () => null,
    (caught: unknown) => caught,
  )
}
