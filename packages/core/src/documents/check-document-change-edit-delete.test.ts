import { describe, expect, it } from 'vitest'
import { buildCalendarEvent } from '../testing/build-calendar-event'
import { adult, check, child, create, eventId, principal } from '../testing/check-fixtures'
import { MEMBER_A, MEMBER_B, deliver, openCopy } from '../testing/document-copies'

describe('checkDocumentChange edit and delete', () => {
  it('lets an adult edit another member’s event', async () => {
    const doc = openCopy('cal', 'cli_a', MEMBER_B)
    const ranges = await create(doc, child, { kind: 'event.create', event: buildCalendarEvent() })

    const result = await check(
      adult,
      doc.applyLocalChange({ kind: 'event.edit', eventId, fields: { title: 'Moved' } }),
      ranges,
    )

    expect(result.ok).toBe(true)
  })

  it('lets a child edit their own event', async () => {
    const doc = openCopy('cal', 'cli_b', MEMBER_B)
    const ranges = await create(doc, child, { kind: 'event.create', event: buildCalendarEvent() })

    const result = await check(
      child,
      doc.applyLocalChange({ kind: 'event.edit', eventId, fields: { title: 'Mine' } }),
      ranges,
    )

    expect(result.ok).toBe(true)
  })

  it('refuses a child editing another member’s event', async () => {
    const doc = openCopy('cal', 'cli_a', MEMBER_A)
    const ranges = await create(doc, adult, { kind: 'event.create', event: buildCalendarEvent() })
    const copy = openCopy('cal', 'cli_b', MEMBER_B)
    deliver(copy, [doc.encodeState()])

    const result = await check(
      child,
      copy.applyLocalChange({ kind: 'event.edit', eventId, fields: { title: 'Mine' } }),
      ranges,
    )

    expect(result).toEqual({ ok: false, reason: 'not_permitted' })
  })

  it('lets a child delete their own event and refuses another member’s', async () => {
    const doc = openCopy('cal', 'cli_a', MEMBER_A)
    const ranges = await create(doc, adult, { kind: 'event.create', event: buildCalendarEvent() })
    const own = openCopy('cal', 'cli_b', MEMBER_B)
    deliver(own, [doc.encodeState()])
    const update = own.applyLocalChange({ kind: 'event.delete', eventId })

    const refused = await check(child, update, ranges)
    const allowed = await check(adult, update, ranges)

    expect(refused).toEqual({ ok: false, reason: 'not_permitted' })
    expect(allowed.ok).toBe(true)
  })

  it('lets a principal with only delete permission delete an event', async () => {
    const doc = openCopy('cal', 'cli_a', MEMBER_A)
    const ranges = await create(doc, adult, { kind: 'event.create', event: buildCalendarEvent() })
    const deleter = principal(['event:delete:any'], MEMBER_B)

    const result = await check(
      deleter,
      doc.applyLocalChange({ kind: 'event.delete', eventId }),
      ranges,
    )

    expect(result.ok).toBe(true)
  })
})
