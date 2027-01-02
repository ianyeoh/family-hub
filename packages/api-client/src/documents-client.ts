import {
  AppError,
  AppendUpdateRequestSchema,
  AppendUpdateResponseSchema,
  DocumentStateResponseSchema,
  DocumentUpdatesQuerySchema,
  DocumentUpdatesResponseSchema,
  ErrorResponseSchema,
  type AppendUpdateResponse,
  type DocumentStateResponse,
  type DocumentUpdatesResponse,
} from '@family-hub/core'
import type { HttpResponse } from './create-api-client'

export type DocumentsFetch = (
  url: string,
  init: { method: 'GET' | 'POST'; headers: Record<string, string>; body?: string },
) => Promise<HttpResponse>

export type DocumentsClientOptions = {
  fetch: DocumentsFetch
  baseUrl: string
  getAuthHeader: () => Promise<string>
  clientId: string
}

export type DocumentsClient = {
  getDocumentState: (docId: string) => Promise<DocumentStateResponse>
  getDocumentUpdates: (input: { docId: string; after: number }) => Promise<DocumentUpdatesResponse>
  appendDocumentUpdate: (input: { docId: string; update: string }) => Promise<AppendUpdateResponse>
}

type Schema<T> = {
  safeParse: (value: unknown) => { success: true; data: T } | { success: false }
}

async function readBody(response: HttpResponse): Promise<unknown> {
  return response.json().catch(() => null)
}

async function toError(response: HttpResponse): Promise<AppError> {
  const parsed = ErrorResponseSchema.safeParse(await readBody(response))
  if (parsed.success) return new AppError(parsed.data.error.code, parsed.data.error.details)
  if (response.status === 429) return new AppError('RATE_LIMITED')
  const isGatewayDenial = response.status === 401 || response.status === 403
  return new AppError(isGatewayDenial ? 'UNAUTHENTICATED' : 'INTERNAL')
}

async function readAuthHeader(getAuthHeader: () => Promise<string>): Promise<string> {
  try {
    return await getAuthHeader()
  } catch (caught) {
    throw caught instanceof AppError ? caught : new AppError('UNAUTHENTICATED')
  }
}

const SLASH_CHAR_CODE = 47

function parseInput<T>(schema: Schema<T>, value: unknown): T {
  const parsed = schema.safeParse(value)
  if (!parsed.success) throw new AppError('VALIDATION_FAILED')
  return parsed.data
}

function trimTrailingSlashes(value: string): string {
  let end = value.length
  while (end > 0 && value.charCodeAt(end - 1) === SLASH_CHAR_CODE) end -= 1
  return value.slice(0, end)
}

export function createDocumentsClient(options: DocumentsClientOptions): DocumentsClient {
  const baseUrl = trimTrailingSlashes(options.baseUrl)

  async function send<T>(
    path: string,
    schema: Schema<T>,
    init: { method: 'GET' | 'POST'; body?: string },
  ): Promise<T> {
    const headers: Record<string, string> = {
      Authorization: await readAuthHeader(options.getAuthHeader),
      'X-Client-Id': options.clientId,
    }
    if (init.body !== undefined) headers['Content-Type'] = 'application/json'
    const response = await Promise.resolve()
      .then(() => options.fetch(`${baseUrl}${path}`, { ...init, headers }))
      .catch(() => {
        throw new AppError('NETWORK')
      })
    if (!response.ok) throw await toError(response)
    const parsed = schema.safeParse(await readBody(response))
    if (!parsed.success) throw new AppError('INTERNAL')
    return parsed.data
  }

  function docPath(docId: string): string {
    return `/api/docs/${encodeURIComponent(docId)}`
  }

  function getDocumentState(docId: string): Promise<DocumentStateResponse> {
    return send(docPath(docId), DocumentStateResponseSchema, { method: 'GET' })
  }

  async function getDocumentUpdates(input: {
    docId: string
    after: number
  }): Promise<DocumentUpdatesResponse> {
    const { after } = parseInput(DocumentUpdatesQuerySchema, { after: input.after })
    const path = `${docPath(input.docId)}/updates?after=${String(after)}`
    return send(path, DocumentUpdatesResponseSchema, { method: 'GET' })
  }

  async function appendDocumentUpdate(input: {
    docId: string
    update: string
  }): Promise<AppendUpdateResponse> {
    const body = parseInput(AppendUpdateRequestSchema, { update: input.update })
    return send(`${docPath(input.docId)}/updates`, AppendUpdateResponseSchema, {
      method: 'POST',
      body: JSON.stringify(body),
    })
  }

  return { getDocumentState, getDocumentUpdates, appendDocumentUpdate }
}
