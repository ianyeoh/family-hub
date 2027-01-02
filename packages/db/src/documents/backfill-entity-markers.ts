import { BatchGetCommand, PutCommand, type BatchGetCommandOutput } from '@aws-sdk/lib-dynamodb'
import { CALENDAR_DOC_ID } from '@family-hub/core'
import type { DbContext } from '../client/db-context'
import { StoreUnavailableError } from '../client/retry-transient'
import { entityMarkerKey } from '../keys/entity-marker-key'
import { markerPut } from './append-items'
import { listDocumentTargets, type DocumentTarget } from './list-document-targets'
import { loadDocumentState } from './load-document-state'
import { readDocumentThrough } from './read-document-around'

const BATCH_SIZE = 100
const MAX_BATCH_ATTEMPTS = 6
const RETRY_BASE_DELAY_MS = 25

function pauseBeforeRetry(attempt: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, RETRY_BASE_DELAY_MS * 2 ** attempt))
}

export interface BackfillDocumentReport {
  householdId: string
  docId: string
  entities: number
  existing: number
  missing: string[]
}

export interface BackfillReport {
  apply: boolean
  documents: BackfillDocumentReport[]
  entities: number
  existing: number
  missing: number
  written: number
}

async function readEntityIds(ctx: DbContext, target: DocumentTarget): Promise<string[]> {
  const { householdId, docId } = target
  const state = await loadDocumentState(ctx, householdId, { docId })
  const document = readDocumentThrough({ docId, state, throughSeq: state.seq })
  const entries =
    docId === CALENDAR_DOC_ID ? document.readCalendarEvents() : document.readListItems()
  return entries.map((entry) => entry.id)
}

async function findExisting(
  ctx: DbContext,
  target: DocumentTarget,
  entityIds: string[],
): Promise<Set<string>> {
  const found = new Set<string>()
  for (let start = 0; start < entityIds.length; start += BATCH_SIZE) {
    const ids = entityIds.slice(start, start + BATCH_SIZE)
    let keys: Record<string, unknown>[] | undefined = ids.map((id) => ({
      ...entityMarkerKey(target.householdId, target.docId, id),
    }))
    for (let attempt = 0; keys !== undefined && keys.length > 0; attempt += 1) {
      if (attempt === MAX_BATCH_ATTEMPTS)
        throw new StoreUnavailableError('backfill.batchGet', 'UnprocessedKeys')
      if (attempt > 0) await pauseBeforeRetry(attempt)
      const result: BatchGetCommandOutput = await ctx.client.send(
        new BatchGetCommand({
          RequestItems: {
            [ctx.tableName]: { Keys: keys, ProjectionExpression: 'entityId', ConsistentRead: true },
          },
        }),
      )
      for (const item of result.Responses?.[ctx.tableName] ?? [])
        found.add(String(item['entityId']))
      keys = result.UnprocessedKeys?.[ctx.tableName]?.Keys
    }
  }
  return found
}

function isTaken(error: unknown): boolean {
  return error instanceof Error && error.name === 'ConditionalCheckFailedException'
}

async function writeMarker(
  ctx: DbContext,
  target: DocumentTarget,
  entityId: string,
): Promise<boolean> {
  try {
    await ctx.client.send(
      new PutCommand(markerPut(ctx, target.householdId, target.docId, entityId)),
    )
    return true
  } catch (error) {
    if (isTaken(error)) return false
    throw error
  }
}

export async function backfillEntityMarkers(
  ctx: DbContext,
  options: { apply: boolean },
): Promise<BackfillReport> {
  const documents: BackfillDocumentReport[] = []
  let written = 0
  for (const target of await listDocumentTargets(ctx)) {
    const entityIds = await readEntityIds(ctx, target)
    const existing = await findExisting(ctx, target, entityIds)
    const missing = entityIds.filter((id) => !existing.has(id))
    if (options.apply) {
      for (const id of missing) if (await writeMarker(ctx, target, id)) written += 1
    }
    documents.push({
      householdId: target.householdId,
      docId: target.docId,
      entities: entityIds.length,
      existing: entityIds.length - missing.length,
      missing,
    })
  }
  const sum = (pick: (entry: BackfillDocumentReport) => number): number =>
    documents.reduce((total, entry) => total + pick(entry), 0)
  return {
    apply: options.apply,
    documents,
    entities: sum((entry) => entry.entities),
    existing: sum((entry) => entry.existing),
    missing: sum((entry) => entry.missing.length),
    written,
  }
}
