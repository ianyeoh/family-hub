import {
  buildCalendarEvent,
  buildListItem,
  removeEntityUpdate,
  removeFieldUpdate,
} from '@family-hub/core/testing'
import { appendDocumentUpdate } from '@family-hub/db'
import { describe, expect, it } from 'vitest'
import { auditEventFor, auditItems, runAudit } from '../testing/audit-testbed'
import { openDocument } from '../testing/document-updates'
import { createProjectorTestbed } from '../testing/projector-testbed'

const { db, seed, append, currentDocument } = await createProjectorTestbed()

function summary(items: Record<string, unknown>[]): unknown[][] {
  return items.map((item) => [item['field'], item['oldValue'], item['newValue']])
}

describe('F78 audit trail for deletes and removed fields', () => {
  it('records a list item delete as one deleted change and no deletedAt', async () => {
    const household = await seed('audit-delete')
    const doc = openDocument(household.listId, household.memberIds.admin ?? '')
    const item = buildListItem()
    await append(household, household.listId, doc.applyLocalChange({ kind: 'item.create', item }))
    const seq = await append(
      household,
      household.listId,
      doc.applyLocalChange({ kind: 'item.delete', itemId: item.id }),
    )

    await runAudit(db, await auditEventFor(db, household, household.listId, seq))

    const items = await auditItems(db, household)
    expect(summary(items)).toEqual([['deleted', false, true]])
    expect(items[0]?.['entityId']).toBe(item.id)
    expect(items[0]?.['by']).toBe(household.memberIds.admin)
  })

  it('records a calendar event delete as one deleted change', async () => {
    const household = await seed('audit-event-delete')
    const calendarId = 'cal'
    const doc = openDocument(calendarId, household.memberIds.admin ?? '')
    const event = buildCalendarEvent()
    await append(household, calendarId, doc.applyLocalChange({ kind: 'event.create', event }))
    const seq = await append(
      household,
      calendarId,
      doc.applyLocalChange({ kind: 'event.delete', eventId: event.id }),
    )

    await runAudit(db, await auditEventFor(db, household, calendarId, seq))

    expect(summary(await auditItems(db, household))).toEqual([['deleted', false, true]])
  })

  it('records a field removed from an item with its old value', async () => {
    const household = await seed('audit-removed-field')
    const doc = openDocument(household.listId, household.memberIds.admin ?? '')
    const item = buildListItem({ notes: 'Wholemeal' })
    await append(household, household.listId, doc.applyLocalChange({ kind: 'item.create', item }))
    const current = await currentDocument(household, household.listId)
    const update = removeFieldUpdate(current, 'items', item.id, 'notes')
    const seq = await appendDocumentUpdate(db, household.householdId, {
      docId: household.listId,
      update,
      by: household.memberIds.admin ?? null,
      clientId: 'cli_a',
      at: '2026-02-01T00:00:00.000Z',
      newRanges: [],
    })

    await runAudit(db, await auditEventFor(db, household, household.listId, seq))

    expect(summary(await auditItems(db, household))).toEqual([['notes', 'Wholemeal', '']])
  })

  it('records an item removed from the document with its last values', async () => {
    const household = await seed('audit-removed-entity')
    const doc = openDocument(household.listId, household.memberIds.admin ?? '')
    const item = buildListItem({ notes: 'Wholemeal' })
    await append(household, household.listId, doc.applyLocalChange({ kind: 'item.create', item }))
    const current = await currentDocument(household, household.listId)
    const seq = await appendDocumentUpdate(db, household.householdId, {
      docId: household.listId,
      update: removeEntityUpdate(current, 'items', item.id),
      by: household.memberIds.admin ?? null,
      clientId: 'cli_a',
      at: '2026-02-01T00:00:00.000Z',
      newRanges: [],
    })

    await runAudit(db, await auditEventFor(db, household, household.listId, seq))

    const [audited, ...rest] = await auditItems(db, household)
    expect(rest).toEqual([])
    expect([audited?.['entityId'], audited?.['field'], audited?.['newValue']]).toEqual([
      item.id,
      'removed',
      null,
    ])
    expect(String(audited?.['oldValue'])).toContain('Wholemeal')
  })
})
