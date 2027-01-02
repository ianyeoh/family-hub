import { UpdateCommand } from '@aws-sdk/lib-dynamodb'
import { buildListItem } from '@family-hub/core/testing'
import { describe, expect, it } from 'vitest'
import { auditEventFor, auditItems, runAudit } from '../testing/audit-testbed'
import { openDocument } from '../testing/document-updates'
import { createProjectorTestbed } from '../testing/projector-testbed'

const { db, seed, append } = await createProjectorTestbed()

let cases = 0

type World = Awaited<ReturnType<typeof seed>>

async function threeEdits(name: string): Promise<{ household: World; seqs: number[] }> {
  const household = await seed(name)
  const doc = openDocument(household.listId, household.memberIds.admin ?? '')
  const item = buildListItem()
  const changes = [
    { kind: 'item.create', item },
    { kind: 'item.edit', itemId: item.id, fields: { title: 'Bread' } },
    { kind: 'item.edit', itemId: item.id, fields: { title: 'Rye' } },
  ] as const
  const seqs: number[] = []
  for (const change of changes) {
    seqs.push(await append(household, household.listId, doc.applyLocalChange(change)))
  }
  return { household, seqs }
}

interface StreamBatch {
  Records: { dynamodb: { NewImage: { at: { S: string } } } }[]
}

function isBatch(value: unknown): value is StreamBatch {
  return typeof value === 'object' && value !== null && 'Records' in value
}

async function batchOf(
  household: World,
  seqs: number[],
  badAt: number,
  at: string,
): Promise<StreamBatch> {
  const records: StreamBatch['Records'] = []
  for (const seq of seqs) {
    const event = await auditEventFor(db, household, household.listId, seq)
    if (!isBatch(event)) throw new Error('not a stream batch')
    for (const record of event.Records) {
      if (seq === badAt) record.dynamodb.NewImage.at = { S: at }
      records.push(record)
    }
  }
  return { Records: records }
}

describe('F78 audit edges', () => {
  it('audits an update against the document as it was before that update', async () => {
    const { household, seqs } = await threeEdits('audit-before')
    const [, secondSeq = 0] = seqs

    await runAudit(db, await auditEventFor(db, household, household.listId, secondSeq))

    const items = await auditItems(db, household)
    expect(items.map((item) => [item['oldValue'], item['newValue']])).toEqual([['Milk', 'Bread']])
  })

  it('keeps the first audit item when the batch is retried', async () => {
    const { household, seqs } = await threeEdits('audit-keep-first')
    const [, secondSeq = 0] = seqs
    const event = await auditEventFor(db, household, household.listId, secondSeq)
    await runAudit(db, event)
    const [stored] = await auditItems(db, household)
    await db.client.send(
      new UpdateCommand({
        TableName: db.tableName,
        Key: { pk: stored?.['pk'], sk: stored?.['sk'] },
        UpdateExpression: 'SET newValue = :value',
        ExpressionAttributeValues: { ':value': 'kept' },
      }),
    )

    await runAudit(db, event)

    const items = await auditItems(db, household)
    expect(items.map((item) => item['newValue'])).toEqual(['kept'])
  })

  it.each(['soon', '2026-02-01', '2026-02-01T00:00:00Z'])(
    'logs ids for a record with the at value %s and audits the rest of the batch',
    async (at) => {
      const { household, seqs } = await threeEdits(`audit-bad-at-${String(++cases)}`)
      const [, secondSeq = 0, thirdSeq = 0] = seqs

      const run = await runAudit(db, await batchOf(household, [secondSeq, thirdSeq], secondSeq, at))

      expect(run.logs).toEqual([
        {
          level: 'error',
          code: 'AUDIT_RECORD_BAD_AT',
          householdId: household.householdId,
          docId: household.listId,
          seq: secondSeq,
        },
      ])
      const items = await auditItems(db, household)
      expect(items.map((item) => [item['oldValue'], item['newValue']])).toEqual([['Bread', 'Rye']])
    },
  )
})
