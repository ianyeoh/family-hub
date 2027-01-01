import { createSharedDocument } from '@family-hub/core'
import { describe, expect, it } from 'vitest'
import { compactDocument } from '../src/index'
import { openCalendar } from './compaction-fixtures'
import { createTestTable } from './create-test-table'
import { NOW } from './document-fixtures'
import { appendChange, checkAgainstIndex, indexItems, seedCalendar } from './index-fixtures'
import { newHouseholdId } from './test-ids'

const ctx = await createTestTable()
const deps = { ctx, clock: { now: (): string => NOW } }
const RENAMES = 200

function forkOf(state: Uint8Array): ReturnType<typeof openCalendar> {
  return createSharedDocument({
    docId: 'cal',
    clock: { now: () => NOW },
    actor: { memberId: null, clientId: 'cli_offline' },
    state,
  })
}

describe('compactDocument index rebuild for offline copies', () => {
  it('accepts a title edit from a copy forked before the renames when compaction ran in between', async () => {
    const householdId = newHouseholdId()
    const { document, ids } = await seedCalendar(ctx, householdId, 1)
    const offline = forkOf(document.encodeState())
    const eventId = ids[0]
    if (eventId === undefined) throw new Error('no event')
    for (let round = 0; round < RENAMES; round += 1) {
      await appendChange(ctx, householdId, document, {
        kind: 'event.edit',
        eventId,
        fields: { title: `r${String(round)}` },
      })
    }
    await compactDocument({ householdId, docId: 'cal' }, deps)

    const edit = offline.applyLocalChange({
      kind: 'event.edit',
      eventId,
      fields: { title: 'from the offline copy' },
    })

    expect((await checkAgainstIndex(ctx, householdId, edit)).ok).toBe(true)
  })

  it('never shortens a stored range of the index', async () => {
    const householdId = newHouseholdId()
    const { document, ids } = await seedCalendar(ctx, householdId, 1)
    const eventId = ids[0]
    if (eventId === undefined) throw new Error('no event')
    for (let round = 0; round < RENAMES; round += 1) {
      await appendChange(ctx, householdId, document, {
        kind: 'event.edit',
        eventId,
        fields: { title: `r${String(round)}` },
      })
    }
    const before = await indexItems(ctx, householdId)

    await compactDocument({ householdId, docId: 'cal' }, deps)

    for (const item of before) {
      const after = (await indexItems(ctx, householdId)).find((entry) => entry['sk'] === item['sk'])
      expect(Number(after?.['length'])).toBeGreaterThanOrEqual(Number(item['length']))
    }
  })
})
