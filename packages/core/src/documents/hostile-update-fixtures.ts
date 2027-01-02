import * as Y from 'yjs'
import { toEventId } from '../domain/event-id'
import { buildCalendarEvent } from '../testing/build-calendar-event'
import { admin, member, create, indexOf, noExisting } from '../testing/check-fixtures'
import { MEMBER_A, openCopy } from '../testing/document-copies'
import {
  checkDocumentChange,
  type CheckDocumentChangeResult,
  type DocumentPrincipal,
  type OriginRange,
} from './check-document-change'
import { rawChange } from '../testing/raw-document-edit'
import type { SharedDocument } from './shared-document'

export const OTHER_ID = toEventId('evt_01HZX3K9M2Q7R8S5T6V0W1XY2B')

export function check(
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

export async function twoEvents(): Promise<{ doc: SharedDocument; ranges: OriginRange[] }> {
  const doc = openCopy('cal', 'cli_a', MEMBER_A)
  const admins = await create(doc, admin, { kind: 'event.create', event: buildCalendarEvent() })
  const members = await create(doc, member, {
    kind: 'event.create',
    event: buildCalendarEvent({ id: OTHER_ID }),
  })
  return { doc, ranges: [...admins, ...members] }
}

export function fieldId(
  ranges: OriginRange[],
  id: string,
  field: string,
): { client: number; clock: number } {
  for (const range of ranges) {
    const offset = range.fields.indexOf(field)
    if (range.eventId === id && offset >= 0) {
      return { client: range.client, clock: range.clock + offset }
    }
  }
  throw new Error(`no ${field} range`)
}

export function titleId(ranges: OriginRange[], id: string): { client: number; clock: number } {
  return fieldId(ranges, id, 'title')
}

export function entityId(ranges: OriginRange[], id: string): { client: number; clock: number } {
  for (const range of ranges) {
    const offset = range.fields.indexOf(null)
    if (range.eventId === id && offset >= 0) {
      return { client: range.client, clock: range.clock + offset }
    }
  }
  throw new Error('no entity range')
}

export function editOwnTitle(doc: SharedDocument): Uint8Array {
  return rawChange(doc, (raw) => {
    raw.getMap<Y.Map<unknown>>('events').get(OTHER_ID)?.set('title', 'mine')
  })
}

export function setTitle(doc: SharedDocument, title: string, seen: Uint8Array[] = []): Uint8Array {
  return rawChange(doc, (raw) => {
    for (const update of seen) Y.applyUpdate(raw, update)
    raw.getMap<Y.Map<unknown>>('events').get(OTHER_ID)?.set('title', title)
  })
}

export function mergedTitle(doc: SharedDocument, updates: Uint8Array[]): unknown {
  const merged = new Y.Doc()
  Y.applyUpdate(merged, doc.encodeState())
  for (const update of updates) Y.applyUpdate(merged, update)
  return merged.getMap<Y.Map<unknown>>('events').get(OTHER_ID)?.get('title')
}

export async function acceptedTitleEdit(
  doc: SharedDocument,
  ranges: OriginRange[],
): Promise<{ first: Uint8Array; accepted: OriginRange[] }> {
  const first = setTitle(doc, 'one')
  const result = await check(member, first, ranges)
  if (!result.ok) throw new Error('setup refused')
  return { first, accepted: result.newRanges }
}
