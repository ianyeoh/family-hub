import * as Y from 'yjs'
import { describe, expect, it } from 'vitest'
import { buildCalendarEvent } from '../testing/build-calendar-event'
import { admin, create, eventId, indexOf, noExisting } from '../testing/check-fixtures'
import { MEMBER_A, openCopy } from '../testing/document-copies'
import {
  checkDocumentChange,
  type CheckDocumentChangeResult,
  type DocumentPrincipal,
  type OriginRange,
} from './check-document-change'
import { rawChange } from '../testing/raw-document-edit'
import type { SharedDocument } from './shared-document'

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

describe('F6 document change check: returned ranges', () => {
  it('returns one range for one new event', async () => {
    const { ranges } = await seeded()

    expect(ranges).toHaveLength(1)
    expect(ranges[0]?.length).toBe(ranges[0]?.fields.length)
  })

  it('returns separate ranges for two events created in one update', async () => {
    const doc = openCopy('cal', 'cli_a', MEMBER_A)
    const update = rawChange(doc, (raw) => {
      raw.transact(() => {
        for (const id of [eventId, 'evt_01HZX3K9M2Q7R8S5T6V0W1XY2B']) {
          const entry = new Y.Map<unknown>()
          raw.getMap('events').set(id, entry)
          entry.set('title', id)
        }
      })
    })

    const result = await check(admin, update, [])

    expect(result.ok && result.newRanges.map((range) => range.eventId)).toEqual([
      eventId,
      'evt_01HZX3K9M2Q7R8S5T6V0W1XY2B',
    ])
  })
})
