import { CALENDAR_DOC_ID } from '@family-hub/core'
import type { DbContext } from '../client/db-context'
import { loadDocumentState } from './load-document-state'
import { readDocumentThrough } from './read-document-around'

export interface ExistingLookup {
  lookup: (ids: string[]) => Promise<boolean[]>
  seenSeq: () => number | undefined
}

export function createExistingLookup(
  ctx: DbContext,
  householdId: string,
  docId: string,
): ExistingLookup {
  let seen: number | undefined
  return {
    seenSeq: () => seen,
    lookup: async (ids): Promise<boolean[]> => {
      const state = await loadDocumentState(ctx, householdId, { docId })
      seen = state.seq
      const document = readDocumentThrough({ docId, state, throughSeq: state.seq })
      const entries =
        docId === CALENDAR_DOC_ID ? document.readCalendarEvents() : document.readListItems()
      const stored = new Set<string>(entries.map((entry) => entry.id))
      return ids.map((id) => stored.has(id))
    },
  }
}
