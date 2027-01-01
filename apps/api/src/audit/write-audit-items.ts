import { ConditionalCheckFailedException } from '@aws-sdk/client-dynamodb'
import { PutCommand } from '@aws-sdk/lib-dynamodb'
import type { FieldChange } from '@family-hub/core'
import { auditKey } from '@family-hub/db'
import { AUDIT_RETENTION_SECONDS } from '../config/audit-retention'
import type { StoredUpdateRecord } from '../projector/parse-stream-event'
import type { AuditDependencies } from './audit-dependencies'

function auditItem(record: StoredUpdateRecord, change: FieldChange, n: number): object {
  const { householdId, docId, seq, at, by, clientId } = record
  return {
    ...auditKey(householdId, at, docId, seq, n),
    entity: 'audit',
    hhId: householdId,
    docId,
    seq,
    at,
    by,
    clientId,
    entityId: change.entityId,
    field: change.field,
    oldValue: change.oldValue,
    newValue: change.newValue,
    ttl: Math.floor(Date.parse(at) / 1000) + AUDIT_RETENTION_SECONDS,
  }
}

async function putOnce(deps: AuditDependencies, item: object): Promise<void> {
  try {
    await deps.db.client.send(
      new PutCommand({
        TableName: deps.db.tableName,
        Item: item,
        ConditionExpression: 'attribute_not_exists(pk)',
      }),
    )
  } catch (error) {
    if (!(error instanceof ConditionalCheckFailedException)) throw error
  }
}

export async function writeAuditItems(
  record: StoredUpdateRecord,
  changes: FieldChange[],
  deps: AuditDependencies,
): Promise<void> {
  await Promise.all(changes.map((change, n) => putOnce(deps, auditItem(record, change, n))))
}
