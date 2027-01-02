import type { MemberId } from '../domain/ids'
import {
  checkDocumentChange,
  type CheckDocumentChangeResult,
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

export const admin = principal(permissionsForRole('admin'), MEMBER_A)
export const member = principal(permissionsForRole('member'), MEMBER_B)
export const device = principal(['event:read', 'list:read', 'list:edit'], null, 'device')
export const deviceWithoutList = principal(['event:read', 'list:read'], null, 'device')
export const nobody = principal([], MEMBER_A)

export const noExisting = (ids: unknown[]): Promise<false[]> =>
  Promise.resolve(ids.map(() => false as const))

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
