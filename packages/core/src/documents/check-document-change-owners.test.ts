import * as Y from 'yjs'
import { describe, expect, it } from 'vitest'
import { toEventId } from '../domain/event-id'
import { buildCalendarEvent } from '../testing/build-calendar-event'
import {
  adult,
  child,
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

async function seeded(who: DocumentPrincipal = adult): Promise<{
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

    const result = await check(adult, update, ranges)

    expect(result).toEqual({ ok: false, reason: 'protected_field' })
  })
})

describe('F6 document change check: delete permission', () => {
  const editorsOnly = principal(['event:edit:any', 'event:edit:own'], MEMBER_B)
  const ownEditorOnly = principal(['event:edit:own'], MEMBER_B)

  it('refuses a delete from a principal that holds edit permissions but no delete permission', async () => {
    const { doc, ranges } = await seeded(child)

    const result = await check(
      editorsOnly,
      doc.applyLocalChange({ kind: 'event.delete', eventId }),
      ranges,
    )

    expect(result).toEqual(REFUSED_NOT_PERMITTED)
  })

  it('refuses a delete of an own event from a principal with only own-edit permission', async () => {
    const { doc, ranges } = await seeded(child)

    const result = await check(
      ownEditorOnly,
      doc.applyLocalChange({ kind: 'event.delete', eventId }),
      ranges,
    )

    expect(result).toEqual(REFUSED_NOT_PERMITTED)
  })

  it('lets a principal with only own-delete permission delete an own event', async () => {
    const { doc, ranges } = await seeded(child)

    const result = await check(
      principal(['event:delete:own'], MEMBER_B),
      doc.applyLocalChange({ kind: 'event.delete', eventId }),
      ranges,
    )

    expect(result.ok).toBe(true)
  })
})

describe('F6 document change check: ownership', () => {
  it('refuses a device without a member to edit an event that has no owner', async () => {
    const deviceEditor = principal(['event:create', 'event:edit:own'], null, 'device')
    const { doc, ranges } = await seeded(deviceEditor)

    const result = await check(
      deviceEditor,
      doc.applyLocalChange({ kind: 'event.edit', eventId, fields: { title: 'x' } }),
      ranges,
    )

    expect(result).toEqual(REFUSED_NOT_PERMITTED)
  })

  it('refuses one update that edits an own event and another member’s event', async () => {
    const otherId = toEventId('evt_01HZX3K9M2Q7R8S5T6V0W1XY2B')
    const doc = openCopy('cal', 'cli_a', MEMBER_A)
    const own = await create(doc, child, { kind: 'event.create', event: buildCalendarEvent() })
    const theirs = await create(doc, adult, {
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

    const result = await check(child, update, [...own, ...theirs])

    expect(result).toEqual(REFUSED_NOT_PERMITTED)
  })
})
