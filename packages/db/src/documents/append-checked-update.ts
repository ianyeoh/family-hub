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
import { createExistingLookup } from './lookup-existing-entities'
import { lookupOriginRanges } from './lookup-origin-ranges'
import { pauseBeforeRetry } from './pause-before-retry'

const MAX_CHECK_ATTEMPTS = 10

export interface CheckedAppendInput {
  docId: string
  update: Uint8Array
  principal: DocumentPrincipal
  by: string | null
  clientId: string
  at: string
}

export type CheckedAppendResult = { ok: true; seq: number } | { ok: false; reason: RejectReason }

function matchesDocument(docId: string, ranges: OriginRange[]): boolean {
  const prefix = docId === CALENDAR_DOC_ID ? 'evt_' : 'itm_'
  return ranges.every((range) => range.eventId.startsWith(prefix))
}

export async function appendCheckedUpdate(
  ctx: DbContext,
  householdId: string,
  input: CheckedAppendInput,
): Promise<CheckedAppendResult> {
  const { docId, update, principal } = input
  for (let attempt = 0; attempt < MAX_CHECK_ATTEMPTS; attempt += 1) {
    const existing = createExistingLookup(ctx, householdId, docId)
    const checked = await checkDocumentChange({
      principal,
      update,
      lookupOrigins: (ids) => lookupOriginRanges(ctx, householdId, { docId }, ids),
      lookupExisting: existing.lookup,
    })
    if (!checked.ok) return checked
    if (!matchesDocument(docId, checked.newRanges)) return { ok: false, reason: 'invalid_document' }
    const expectedSeq = existing.seenSeq()
    try {
      const seq = await appendDocumentUpdate(ctx, householdId, {
        docId,
        update,
        by: input.by,
        clientId: input.clientId,
        at: input.at,
        newRanges: checked.newRanges,
        ...(expectedSeq === undefined ? {} : { expectedSeq }),
      })
      return { ok: true, seq }
    } catch (error) {
      const retry =
        expectedSeq !== undefined && error instanceof AppError && error.code === 'CONFLICT'
      if (!retry) throw error
      await pauseBeforeRetry(attempt)
    }
  }
  throw new AppError('CONFLICT')
}
