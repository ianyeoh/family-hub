import { describe, expect, it } from 'vitest'
import { buildCalendarEvent } from '../testing/build-calendar-event'
import { admin, check, create, eventId, member, principal } from '../testing/check-fixtures'
import { MEMBER_A, MEMBER_B, deliver, openCopy } from '../testing/document-copies'

describe('checkDocumentChange edit and delete', () => {
  it('lets an admin edit another member’s event', async () => {
    const doc = openCopy('cal', 'cli_a', MEMBER_B)
    const ranges = await create(doc, member, { kind: 'event.create', event: buildCalendarEvent() })

    const result = await check(
      admin,
      doc.applyLocalChange({ kind: 'event.edit', eventId, fields: { title: 'Moved' } }),
      ranges,
    )

    expect(result.ok).toBe(true)
  })

  it('lets a member edit their own event', async () => {
    const doc = openCopy('cal', 'cli_b', MEMBER_B)
    const ranges = await create(doc, member, { kind: 'event.create', event: buildCalendarEvent() })

    const result = await check(
      member,
      doc.applyLocalChange({ kind: 'event.edit', eventId, fields: { title: 'Mine' } }),
      ranges,
    )

    expect(result.ok).toBe(true)
  })

  it('lets a member edit another member’s event', async () => {
    const doc = openCopy('cal', 'cli_a', MEMBER_A)
    const ranges = await create(doc, admin, { kind: 'event.create', event: buildCalendarEvent() })
    const copy = openCopy('cal', 'cli_b', MEMBER_B)
    deliver(copy, [doc.encodeState()])

    const result = await check(
      member,
      copy.applyLocalChange({ kind: 'event.edit', eventId, fields: { title: 'Mine' } }),
      ranges,
    )

    expect(result.ok).toBe(true)
  })

  it('lets a member delete another member’s event', async () => {
    const doc = openCopy('cal', 'cli_a', MEMBER_A)
    const ranges = await create(doc, admin, { kind: 'event.create', event: buildCalendarEvent() })
    const copy = openCopy('cal', 'cli_b', MEMBER_B)
    deliver(copy, [doc.encodeState()])

    const result = await check(
      member,
      copy.applyLocalChange({ kind: 'event.delete', eventId }),
      ranges,
    )

    expect(result.ok).toBe(true)
  })

  it('lets a principal with only delete permission delete an event', async () => {
    const doc = openCopy('cal', 'cli_a', MEMBER_A)
    const ranges = await create(doc, admin, { kind: 'event.create', event: buildCalendarEvent() })
    const deleter = principal(['event:delete'], MEMBER_B)

    const result = await check(
      deleter,
      doc.applyLocalChange({ kind: 'event.delete', eventId }),
      ranges,
    )

    expect(result.ok).toBe(true)
  })
})
