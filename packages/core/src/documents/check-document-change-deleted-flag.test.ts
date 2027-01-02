import { describe, expect, it } from 'vitest'
import { buildCalendarEvent } from '../testing/build-calendar-event'
import { admin, check, create, eventId } from '../testing/check-fixtures'
import { MEMBER_A, openCopy } from '../testing/document-copies'
import type { OriginRange } from './check-document-change'
import type { SharedDocument } from './shared-document'
import { eventEntry, rawChange } from '../testing/raw-document-edit'

async function seeded(): Promise<{ doc: SharedDocument; ranges: OriginRange[] }> {
  const doc = openCopy('cal', 'cli_a', MEMBER_A)
  const ranges = await create(doc, admin, { kind: 'event.create', event: buildCalendarEvent() })
  return { doc, ranges }
}

describe('F6 document change check: deleted flag', () => {
  it('refuses setting deleted back to false on a deleted event', async () => {
    const { doc, ranges } = await seeded()
    const deleted = await check(
      admin,
      doc.applyLocalChange({ kind: 'event.delete', eventId }),
      ranges,
    )
    if (!deleted.ok) throw new Error('setup refused')
    const update = rawChange(doc, (raw) => {
      eventEntry(raw).set('deleted', false)
    })

    const result = await check(admin, update, [...ranges, ...deleted.newRanges])

    expect(result).toEqual({ ok: false, reason: 'delete_not_allowed' })
  })

  it('refuses deleted true written twice in one update', async () => {
    const { doc, ranges } = await seeded()
    const update = rawChange(doc, (raw) => {
      raw.transact(() => {
        eventEntry(raw).set('deleted', true)
        eventEntry(raw).set('deleted', true)
      })
    })

    const result = await check(admin, update, ranges)

    expect(result).toEqual({ ok: false, reason: 'invalid_document' })
  })

  it('accepts deleted true written once in one update', async () => {
    const { doc, ranges } = await seeded()
    const update = rawChange(doc, (raw) => {
      eventEntry(raw).set('deleted', true)
    })

    const result = await check(admin, update, ranges)

    expect(result.ok).toBe(true)
  })
})
