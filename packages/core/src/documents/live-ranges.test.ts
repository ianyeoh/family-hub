import { describe, expect, it } from 'vitest'
import { buildCalendarEvent } from '../testing/build-calendar-event'
import { admin, create, eventId, indexOf } from '../testing/check-fixtures'
import { MEMBER_A, MEMBER_B, openCopy } from '../testing/document-copies'
import { checkDocumentChange, type OriginRange } from './check-document-change'
import { buildLiveRanges } from './live-ranges'

function total(ranges: OriginRange[]): number {
  return ranges.reduce((sum, range) => sum + range.length, 0)
}

describe('buildLiveRanges', () => {
  it('returns the ranges the append path built for an unedited event', async () => {
    const doc = openCopy('cal', 'cli_a', MEMBER_A)
    const created = await create(doc, admin, { kind: 'event.create', event: buildCalendarEvent() })

    expect(buildLiveRanges(doc.encodeState(), created)).toEqual(created)
  })

  it('leaves out the values an edit replaced and splits the range around them', async () => {
    const doc = openCopy('cal', 'cli_a', MEMBER_A)
    const created = await create(doc, admin, { kind: 'event.create', event: buildCalendarEvent() })
    const edit = doc.applyLocalChange({ kind: 'event.edit', eventId, fields: { title: 'new' } })
    const edited = await checkDocumentChange({
      principal: admin,
      update: edit,
      lookupOrigins: indexOf(created),
      lookupExisting: (ids) => Promise.resolve(ids.map(() => false)),
    })
    if (!edited.ok) throw new Error(edited.reason)

    const live = buildLiveRanges(doc.encodeState(), [...created, ...edited.newRanges])

    expect(total(live)).toBe(total(created))
    expect(live.length).toBeGreaterThan(created.length)
    expect(live.flatMap((range) => range.fields).filter((field) => field === 'title')).toHaveLength(
      1,
    )
  })

  it('takes the owner of each event from the existing ranges', async () => {
    const doc = openCopy('cal', 'cli_a', MEMBER_B)
    const created = await create(doc, admin, { kind: 'event.create', event: buildCalendarEvent() })
    const owned = created.map((range) => ({ ...range, owner: MEMBER_B }))

    expect(buildLiveRanges(doc.encodeState(), owned).every((r) => r.owner === MEMBER_B)).toBe(true)
    expect(buildLiveRanges(doc.encodeState(), []).every((r) => r.owner === null)).toBe(true)
  })
})
