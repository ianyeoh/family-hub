import {
  createSharedDocument,
  type DocumentChange,
  type SharedDocument,
  toEventId,
  toListItemId,
  toMemberId,
} from '@family-hub/core'
import { buildCalendarEvent, buildListItem } from '@family-hub/core/testing'
import { newId } from './new-id'

const FIRST_MS = Date.parse('2026-02-01T00:00:00.000Z')

function stepClock(): { now: () => string } {
  let tick = 0
  return {
    now: (): string => {
      tick += 1
      return new Date(FIRST_MS + tick * 1000).toISOString()
    },
  }
}

export function openDocument(
  docId: string,
  memberId: string,
  state?: Uint8Array,
  clientId: string = newId('cli'),
): SharedDocument {
  return createSharedDocument({
    docId,
    clock: stepClock(),
    actor: { memberId: toMemberId(memberId), clientId },
    ...(state === undefined ? {} : { state }),
  })
}

export function toBase64(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString('base64')
}

export function changeUpdate(
  docId: string,
  memberId: string,
  change: DocumentChange,
): { update: Uint8Array; document: SharedDocument } {
  const document = openDocument(docId, memberId)
  return { update: document.applyLocalChange(change), document }
}

export function eventCreate(id?: string): DocumentChange {
  return {
    kind: 'event.create',
    event: buildCalendarEvent(id === undefined ? {} : { id: toEventId(id) }),
  }
}

export function itemCreate(id?: string): DocumentChange {
  return {
    kind: 'item.create',
    item: buildListItem(id === undefined ? {} : { id: toListItemId(id) }),
  }
}
