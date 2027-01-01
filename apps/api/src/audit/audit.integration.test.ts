import { buildListItem } from '@family-hub/core/testing'
import { describe, expect, it } from 'vitest'
import { openDocument } from '../testing/document-updates'
import {
  auditEventFor,
  auditItems,
  removalEvent,
  runAudit,
  undecodableEvent,
} from '../testing/audit-testbed'
import { createProjectorTestbed } from '../testing/projector-testbed'

const { db, seed, append } = await createProjectorTestbed()
const THIRTY_DAYS_SECONDS = 2_592_000

async function editedList(name: string): Promise<{
  household: Awaited<ReturnType<typeof seed>>
  editSeq: number
}> {
  const household = await seed(name)
  const doc = openDocument(household.listId, household.memberIds.adult ?? '')
  const item = buildListItem()
  await append(household, household.listId, doc.applyLocalChange({ kind: 'item.create', item }))
  const editSeq = await append(
    household,
    household.listId,
    doc.applyLocalChange({
      kind: 'item.edit',
      itemId: item.id,
      fields: { title: 'Bread', notes: 'Wholemeal' },
    }),
  )
  return { household, editSeq }
}

describe('F78 audit', () => {
  it('writes one audit item per changed field with a 30 day ttl', async () => {
    const { household, editSeq } = await editedList('audit-fields')

    await runAudit(db, await auditEventFor(db, household, household.listId, editSeq))

    const items = await auditItems(db, household)
    expect(items.map((item) => item['field'])).toEqual(['notes', 'title'])
    expect(items.map((item) => item['newValue'])).toEqual(['Wholemeal', 'Bread'])
    expect(items.map((item) => item['oldValue'])).toEqual(['', 'Milk'])
    for (const item of items) {
      const at = Math.floor(Date.parse(String(item['at'])) / 1000)
      expect(item['ttl']).toBe(at + THIRTY_DAYS_SECONDS)
      expect(item['by']).toBe(household.memberIds.adult)
      expect(item['entityId']).toBe(buildListItem().id)
    }
  })

  it('writes no duplicate when the batch is retried', async () => {
    const { household, editSeq } = await editedList('audit-retry')
    const event = await auditEventFor(db, household, household.listId, editSeq)

    await runAudit(db, event)
    const first = await auditItems(db, household)
    await runAudit(db, event)

    expect(await auditItems(db, household)).toEqual(first)
  })

  it('ignores TTL removal records', async () => {
    const { household, editSeq } = await editedList('audit-removal')

    const run = await runAudit(db, removalEvent(household, household.listId, editSeq))

    expect(await auditItems(db, household)).toEqual([])
    expect(run.logs).toEqual([])
  })

  it('logs an error with ids only and skips a record that cannot be decoded', async () => {
    const { household, editSeq } = await editedList('audit-undecodable')

    const run = await runAudit(db, undecodableEvent(household, household.listId, editSeq))

    expect(await auditItems(db, household)).toEqual([])
    expect(run.logs).toEqual([
      {
        level: 'error',
        code: 'AUDIT_RECORD_UNDECODABLE',
        key: `UPD#${household.listId}#${String(editSeq).padStart(12, '0')}`,
      },
    ])
  })
})
