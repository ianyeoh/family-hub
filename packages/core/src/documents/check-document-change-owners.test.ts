import * as Y from 'yjs'
import { describe, expect, it } from 'vitest'
import { toEventId } from '../domain/event-id'
import { buildCalendarEvent } from '../testing/build-calendar-event'
import {
  admin,
  member,
  create,
  eventId,
  indexOf,
  noExisting,
  principal,
} from '../testing/check-fixtures'
import { MEMBER_A, MEMBER_B, openCopy } from '../testing/document-copies'
import {
  checkDocumentChange,
  type CheckDocumentChangeResult,
  type DocumentPrincipal,
  type OriginRange,
} from './check-document-change'
import { eventEntry, rawChange } from '../testing/raw-document-edit'
import type { SharedDocument } from './shared-document'

const REFUSED_NOT_PERMITTED = { ok: false, reason: 'not_permitted' }

function check(
  who: DocumentPrincipal,
  update: Uint8Array,
  ranges: OriginRange[],
): Promise<CheckDocumentChangeResult> {
  return checkDocumentChange({
    principal: who,
    update,
    lookupOrigins: indexOf(ranges),
    lookupExisting: noExisting,
  })
}

async function seeded(who: DocumentPrincipal = admin): Promise<{
  doc: SharedDocument
  ranges: OriginRange[]
}> {
  const doc = openCopy('cal', 'cli_a', MEMBER_A)
  const ranges = await create(doc, who, { kind: 'event.create', event: buildCalendarEvent() })
  return { doc, ranges }
}

describe('F6 document change check: protected fields', () => {
  it.each(['id', 'createdBy', 'createdAt'])('refuses a first write to %s', async (field) => {
    const { doc, ranges } = await seeded()
    const update = rawChange(doc, (raw) => {
      eventEntry(raw).set(field, 'changed')
    })

    const result = await check(admin, update, ranges)

    expect(result).toEqual({ ok: false, reason: 'protected_field' })
  })
})

describe('F6 document change check: delete permission', () => {
  const editorOnly = principal(['event:edit'], MEMBER_B)

  it('refuses a delete from a principal that holds edit permission but no delete permission', async () => {
    const { doc, ranges } = await seeded(member)

    const result = await check(
      editorOnly,
      doc.applyLocalChange({ kind: 'event.delete', eventId }),
      ranges,
    )

    expect(result).toEqual(REFUSED_NOT_PERMITTED)
  })

  it('lets a principal with only delete permission delete another member’s event', async () => {
    const { doc, ranges } = await seeded(admin)

    const result = await check(
      principal(['event:delete'], MEMBER_B),
      doc.applyLocalChange({ kind: 'event.delete', eventId }),
      ranges,
    )

    expect(result.ok).toBe(true)
  })
})

describe('F6 document change check: edit permission', () => {
  it('refuses a device that holds no edit permission to edit an event', async () => {
    const deviceCreator = principal(['event:create'], null, 'device')
    const { doc, ranges } = await seeded(deviceCreator)

    const result = await check(
      deviceCreator,
      doc.applyLocalChange({ kind: 'event.edit', eventId, fields: { title: 'x' } }),
      ranges,
    )

    expect(result).toEqual(REFUSED_NOT_PERMITTED)
  })

  it('lets one update edit an own event and another member’s event', async () => {
    const otherId = toEventId('evt_01HZX3K9M2Q7R8S5T6V0W1XY2B')
    const doc = openCopy('cal', 'cli_a', MEMBER_A)
    const own = await create(doc, member, { kind: 'event.create', event: buildCalendarEvent() })
    const theirs = await create(doc, admin, {
      kind: 'event.create',
      event: buildCalendarEvent({ id: otherId }),
    })
    const update = rawChange(doc, (raw) => {
      raw.transact(() => {
        eventEntry(raw).set('title', 'mine')
        const other = raw.getMap<Y.Map<unknown>>('events').get(otherId)
        other?.set('title', 'theirs')
      })
    })

    const result = await check(member, update, [...own, ...theirs])

    expect(result.ok).toBe(true)
  })
})
