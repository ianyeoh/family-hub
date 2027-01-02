import {
  AppError,
  CALENDAR_DOC_ID,
  checkDocumentChange,
  type DocumentPrincipal,
  type OriginRange,
  type RejectReason,
} from '@family-hub/core'
import type { DbContext } from '../client/db-context'
import { appendDocumentUpdate } from './append-document-update'
import { getDocumentMeta } from './document-meta'
import { createExistingLookup } from './lookup-existing-entities'
import { lookupOriginRanges } from './lookup-origin-ranges'
import { pauseBeforeRetry } from './pause-before-retry'

const MAX_CHECK_ATTEMPTS = 10
const CHECK_BUDGET_MS = 5000

export interface CheckedAppendInput {
  docId: string
  update: Uint8Array
  principal: DocumentPrincipal
  by: string | null
  clientId: string
  at: string
  existence?: 'load' | 'marker'
}

export type CheckedAppendResult = { ok: true; seq: number } | { ok: false; reason: RejectReason }

function matchesDocument(docId: string, ranges: OriginRange[]): boolean {
  const prefix = docId === CALENDAR_DOC_ID ? 'evt_' : 'itm_'
  return ranges.every((range) => range.eventId.startsWith(prefix))
}

function isMarkerRefusal(error: unknown): boolean {
  return (
    error instanceof AppError &&
    error.code === 'DOCUMENT_UPDATE_REJECTED' &&
    !Array.isArray(error.details) &&
    error.details?.['reason'] === 'not_permitted'
  )
}

function neverExisting(ids: string[]): Promise<boolean[]> {
  return Promise.resolve(ids.map(() => false))
}

export async function appendCheckedUpdate(
  ctx: DbContext,
  householdId: string,
  input: CheckedAppendInput,
): Promise<CheckedAppendResult> {
  const { docId, update, principal } = input
  const useMarkers = input.existence === 'marker'
  const startedAt = performance.now()
  for (let attempt = 0; attempt < MAX_CHECK_ATTEMPTS; attempt += 1) {
    const existing = useMarkers
      ? { lookup: neverExisting, seenSeq: (): undefined => undefined }
      : createExistingLookup(ctx, householdId, docId)
    const checked = await checkDocumentChange({
      principal,
      update,
      lookupOrigins: (ids) => lookupOriginRanges(ctx, householdId, { docId }, ids),
      lookupExisting: existing.lookup,
    })
    if (!checked.ok) return checked
    if (!matchesDocument(docId, checked.newRanges)) return { ok: false, reason: 'invalid_document' }
    const expectedSeq =
      useMarkers && checked.createdIds.length > 0
        ? ((await getDocumentMeta(ctx, householdId, docId))?.seq ?? 0)
        : existing.seenSeq()
    try {
      const seq = await appendDocumentUpdate(ctx, householdId, {
        docId,
        update,
        by: input.by,
        clientId: input.clientId,
        at: input.at,
        newRanges: checked.newRanges,
        ...(expectedSeq === undefined ? {} : { expectedSeq }),
        ...(useMarkers ? { markerIds: checked.createdIds } : {}),
      })
      return { ok: true, seq }
    } catch (error) {
      if (useMarkers && isMarkerRefusal(error)) return { ok: false, reason: 'not_permitted' }
      const retry =
        expectedSeq !== undefined && error instanceof AppError && error.code === 'CONFLICT'
      if (!retry || performance.now() - startedAt > CHECK_BUDGET_MS) throw error
      await pauseBeforeRetry(attempt)
    }
  }
  throw new AppError('CONFLICT')
}
