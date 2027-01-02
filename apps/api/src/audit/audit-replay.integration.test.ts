import { COMPACTION_UPDATE_THRESHOLD, toListItemId } from '@family-hub/core'
import { buildListItem } from '@family-hub/core/testing'
import { appendDocumentUpdate } from '@family-hub/db'
import { describe, expect, it } from 'vitest'
import { auditEventFor, auditItems, runAudit } from '../testing/audit-testbed'
import { openDocument } from '../testing/document-updates'
import { createProjectorTestbed } from '../testing/projector-testbed'

const { db, seed } = await createProjectorTestbed()
const AT = '2026-02-01T00:00:00.000Z'
const TIMEOUT_MS = 60_000
const CPU_SLOWDOWN = 10

describe('F78 audit replay of a full update tail', () => {
  it('audits the last update before compaction within half the timeout at Lambda speed', async () => {
    const household = await seed('audit-replay')
    const doc = openDocument(household.listId, household.memberIds.adult ?? '')
    const last = COMPACTION_UPDATE_THRESHOLD - 1
    for (let index = 0; index <= last; index += 1) {
      const id = toListItemId(`itm_${String(index).padStart(26, '0').replace(/0/g, 'A')}`)
      const update = doc.applyLocalChange({ kind: 'item.create', item: buildListItem({ id }) })
      await appendDocumentUpdate(db, household.householdId, {
        docId: household.listId,
        update,
        by: household.memberIds.adult ?? null,
        clientId: 'cli_a',
        at: AT,
        newRanges: [],
      })
    }
    const event = await auditEventFor(db, household, household.listId, last + 1)
    const started = Date.now()

    const run = await runAudit(db, event)

    const elapsed = Date.now() - started
    expect(run.logs).toEqual([])
    expect((await auditItems(db, household)).length).toBeGreaterThan(0)
    expect(elapsed * CPU_SLOWDOWN).toBeLessThan(TIMEOUT_MS / 2)
  })
})
