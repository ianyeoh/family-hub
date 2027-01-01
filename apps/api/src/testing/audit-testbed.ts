import { updateKey, type DbContext } from '@family-hub/db'
import { handleAuditEvent } from '../audit/handle-audit-event'
import type { AuditLog } from '../audit/audit-dependencies'
import type { HouseholdWorld } from '../isolation/two-households'
import { itemsWithPrefix } from './docs-request'
import { streamEventFor } from './stream-record'

export interface AuditRun {
  logs: AuditLog[]
}

export async function runAudit(db: DbContext, event: unknown): Promise<AuditRun> {
  const run: AuditRun = { logs: [] }
  await handleAuditEvent(event, { db, writeLog: (entry) => run.logs.push(entry) })
  return run
}

export async function auditEventFor(
  db: DbContext,
  household: HouseholdWorld,
  docId: string,
  seq: number,
): Promise<unknown> {
  return await streamEventFor(db, household.householdId, docId, seq)
}

export async function auditItems(
  db: DbContext,
  household: HouseholdWorld,
): Promise<Record<string, unknown>[]> {
  const items = await itemsWithPrefix(db, household.householdId, 'AUDIT#')
  return items.flatMap((item) =>
    typeof item === 'object' && item !== null ? [Object.fromEntries(Object.entries(item))] : [],
  )
}

export function removalEvent(household: HouseholdWorld, docId: string, seq: number): unknown {
  const { pk, sk } = updateKey(household.householdId, docId, seq)
  return {
    Records: [{ eventName: 'REMOVE', dynamodb: { Keys: { pk: { S: pk }, sk: { S: sk } } } }],
  }
}

export function undecodableEvent(household: HouseholdWorld, docId: string, seq: number): unknown {
  const { pk, sk } = updateKey(household.householdId, docId, seq)
  return {
    Records: [
      {
        eventName: 'INSERT',
        dynamodb: { Keys: { pk: { S: pk }, sk: { S: sk } }, NewImage: { hhId: { S: 'x' } } },
      },
    ],
  }
}
