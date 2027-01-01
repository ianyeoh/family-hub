import { AppError, CALENDAR_DOC_ID, isEntityId, type Session } from '@family-hub/core'
import { listExists, type DbContext } from '@family-hub/db'
import type { Context } from 'hono'
import type { AppEnv } from '../app-env'

export type DocumentKind = 'calendar' | 'list'

export interface Caller {
  session: Session
  householdId: string
}

export function callerOf(c: Context<AppEnv>): Caller {
  const session = c.get('session')
  if (session === undefined) throw new AppError('UNAUTHENTICATED')
  if (session.householdId === null) throw new AppError('FORBIDDEN')
  return { session, householdId: session.householdId }
}

export function kindOf(docId: string): DocumentKind {
  if (docId === CALENDAR_DOC_ID) return 'calendar'
  if (docId.startsWith('lst_')) return 'list'
  throw new AppError('NOT_FOUND')
}

export async function requireKnownDocument(
  dbContext: DbContext,
  householdId: string,
  docId: string,
  kind: DocumentKind,
): Promise<void> {
  if (kind === 'calendar') return
  const found = isEntityId('lst', docId) && (await listExists(dbContext, householdId, docId))
  if (!found) throw new AppError('NOT_FOUND')
}
