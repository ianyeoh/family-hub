import { COMPACTION_UPDATE_THRESHOLD } from '@family-hub/core'
import { buildListItem } from '@family-hub/core/testing'
import { appendDocumentUpdate, compactDocument } from '@family-hub/db'
import { toListItemId } from '@family-hub/core'
import { describe, expect, it } from 'vitest'
import { auditEventFor, auditItems, runAudit } from '../testing/audit-testbed'
import { openDocument } from '../testing/document-updates'
import { createProjectorTestbed } from '../testing/projector-testbed'

const { db, seed } = await createProjectorTestbed()
const AT = '2026-02-01T00:00:00.000Z'

describe('F78 audit with a snapshot', () => {
  it('skips an update the snapshot already covers and logs a warning', async () => {
    const household = await seed('audit-snapshot')
    const doc = openDocument(household.listId, household.memberIds.adult ?? '')
    for (let index = 0; index < COMPACTION_UPDATE_THRESHOLD; index += 1) {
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
    await compactDocument(
      { householdId: household.householdId, docId: household.listId },
      { ctx: db, clock: { now: () => AT } },
    )

    const run = await runAudit(db, await auditEventFor(db, household, household.listId, 10))

    expect(await auditItems(db, household)).toEqual([])
    expect(run.logs).toEqual([
      {
        level: 'warn',
        code: 'AUDIT_SNAPSHOT_COVERS_UPDATE',
        householdId: household.householdId,
        docId: household.listId,
        seq: 10,
      },
    ])
  })
})
