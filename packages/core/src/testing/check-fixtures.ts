import * as Y from 'yjs'
import type { MemberId } from '../domain/ids'
import {
  checkDocumentChange,
  type DocumentPrincipal,
  type IdRange,
  type OriginRange,
} from '../documents/check-document-change'
import type { SharedDocument } from '../documents/shared-document'
import { permissionsForRole } from '../permissions/permissions-for-role'
import type { Permission } from '../permissions/permission'
import { buildCalendarEvent } from './build-calendar-event'
import { buildListItem } from './build-list-item'
import { MEMBER_A, MEMBER_B } from './document-copies'

export const eventId = buildCalendarEvent().id
export const itemId = buildListItem().id

export function principal(
  permissions: Permission[],
  memberId: MemberId | null,
  kind: 'member' | 'device' = 'member',
): DocumentPrincipal {
  return { permissions, memberId, kind }
}

export const adult = principal(permissionsForRole('adult'), MEMBER_A)
export const child = principal(permissionsForRole('child'), MEMBER_B)
export const device = principal(['event:read', 'list:read', 'list:edit'], null, 'device')
export const deviceWithoutList = principal(['event:read', 'list:read'], null, 'device')
export const nobody = principal([], MEMBER_A)

export const noExisting = (ids: unknown[]): Promise<null[]> => Promise.resolve(ids.map(() => null))

export function indexOf(
  ranges: OriginRange[],
): (ids: IdRange[]) => Promise<(OriginRange | null)[]> {
  return (ids) =>
    Promise.resolve(
      ids.map(
        (id) =>
          ranges.find(
            (range) =>
              range.client === id.client &&
              id.clock >= range.clock &&
              id.clock < range.clock + range.length,
          ) ?? null,
      ),
    )
}

export async function create(
  doc: SharedDocument,
  who: DocumentPrincipal,
  change: Parameters<SharedDocument['applyLocalChange']>[0],
): Promise<OriginRange[]> {
  const result = await checkDocumentChange({
    principal: who,
    update: doc.applyLocalChange(change),
    lookupOrigins: indexOf([]),
    lookupExisting: noExisting,
  })
  if (!result.ok) throw new Error(`create refused: ${result.reason}`)
  return result.newRanges
}

export function rawChange(doc: SharedDocument, run: (raw: Y.Doc) => void): Uint8Array {
  const raw = new Y.Doc()
  Y.applyUpdate(raw, doc.encodeState())
  let captured: Uint8Array = new Uint8Array(0)
  raw.on('update', (update: Uint8Array) => {
    captured = update
  })
  run(raw)
  return captured
}

export function eventEntry(raw: Y.Doc): Y.Map<unknown> {
  const entry = raw.getMap<Y.Map<unknown>>('events').get(eventId)
  if (!entry) throw new Error('missing event')
  return entry
}
